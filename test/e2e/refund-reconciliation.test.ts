import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Kafka } from 'kafkajs';
import { MongoClient } from 'mongodb';
import request from 'supertest';
import { AppModule, p2Config } from '../../src/app.module';
import { parseFinancialEvent, refundKey } from '../../src/events/financial-event';
import { eventKey, parsePurchaseEvent } from '../../src/events/purchase-event';
import { INTEGRATION_RECORDS, type IntegrationRecord } from '../../src/ledger/purchase-ledger';
import { REFUND_CASES, REFUND_EFFECTS, type RefundCase, type RefundEffect } from '../../src/ledger/refund-case';
import { isolatedSettings } from '../fixtures/isolated-settings';
import { purchase } from '../fixtures/purchase';
import { refund } from '../fixtures/refund';

async function until(description: string, condition: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 15_000;
  do {
    if (await condition()) return;
    await delay(100);
  } while (Date.now() < deadline);
  throw new Error('Timed out waiting for ' + description);
}

async function createApp(settings: ReturnType<typeof isolatedSettings>): Promise<INestApplication> {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(p2Config.KEY).useValue(settings).compile();
  return module.createNestApplication({ logger: false });
}

const netPath = '/v1/reports/net-revenue';

function reportBody(
  tenantId: string, grossAmountMinor: string, appliedRefundAmountMinor: string, netAmountMinor: string,
  appliedRefundCount: string, pendingRefundCount = '0', ledgerCoverage = 'local_ledger',
  coverageReviewRefundCount = '0',
) {
  return {
    metric: 'net_revenue', source: 'payments', currency: 'USD', tenantId, grossAmountMinor,
    appliedRefundAmountMinor, netAmountMinor, appliedRefundCount, ledgerCoverage, pendingRefundCount,
    coverageReviewRefundCount,
  };
}

test('pending refunds survive a restart, reconcile in scope and report net revenue',
  { timeout: 65_000 }, async () => {
    const settings = isolatedSettings();
    const { database, group, reportTokenA, reportTokenB, tokenA, tokenB, topic } = settings;
    assert.ok(reportTokenA && reportTokenB);
    const admin = new Kafka({ brokers: settings.brokers, requestTimeout: 4000, retry: { retries: 1 } }).admin();
    const mongo = new MongoClient(settings.mongoUri, { serverSelectionTimeoutMS: 5000 });
    const db = mongo.db(database);
    const cases = db.collection<RefundCase>(REFUND_CASES);
    const effects = db.collection<RefundEffect>(REFUND_EFFECTS);
    const receipts = db.collection<{ _id: string }>(INTEGRATION_RECORDS);
    const parsed = parseFinancialEvent(refund);
    assert.equal(parsed.eventType, 'refund.confirmed');
    const caseId = refundKey(parsed);
    const readCase = () => cases.findOne({ _id: caseId });
    const positions = async () => ({
      next: (await admin.fetchOffsets({ groupId: group, topics: [topic] }))[0]?.partitions[0]?.offset,
      end: (await admin.fetchTopicOffsets(topic))[0]?.high,
    });
    const waitForCommit = (next: string) => until('commit ' + next, async () => (await positions()).next === next);
    let app: INestApplication | undefined;
    async function start() {
      app = await createApp(settings);
      await app.listen(0, settings.host);
      const api = request(await app.getUrl());
      await until('consumer readiness', async () => (await api.get('/health/ready')).status === 200);
      return api;
    }

    try {
      await admin.connect();
      assert.equal(await admin.createTopics({ topics: [{ topic, numPartitions: 1, replicationFactor: 1 }] }), true);
      let api = await start();
      const submit = (token: string, body: object) => api.post('/v1/events').auth(token, { type: 'bearer' }).send(body);
      const report = (token: string) => api.get(netPath).auth(token, { type: 'bearer' });
      const initial = await positions();
      console.info('Refund reconciliation fixture', JSON.stringify({ database, group, topic }));
      await api.post('/v1/events').send(refund).expect(401);
      await submit(reportTokenA, refund).expect(401);
      await submit(tokenB, refund).expect(403);
      await submit(tokenA, { ...refund, source: 'other' }).expect(400);
      await api.get(netPath).expect(401);
      await report(tokenA).expect(401);
      await report(reportTokenA).query({ tenantId: 'academy_002' }).expect(403);
      await report(reportTokenA).query({ source: 'other' }).expect(403);
      await report(reportTokenB).query({ tenantId: 'academy_001' }).expect(403);
      assert.deepEqual(await positions(), initial);

      await submit(tokenA, refund).expect(202);
      await waitForCommit('1');
      const original = await readCase();
      assert.ok(original?.nextAttemptAt);
      assert.equal(original.status, 'pending');
      assert.equal(original.reason, 'awaiting_purchase');
      assert.equal(original.firstEventId, refund.eventId);
      assert.deepEqual(original.kafka, { topic, partition: 0, offset: '0' });
      assert.ok(await receipts.findOne({ _id: eventKey(parsed) }));
      assert.equal(await effects.countDocuments(), 0);
      await report(reportTokenA).expect(200, reportBody('academy_001', '0', '0', '0', '0', '1'));

      await submit(tokenA, refund).expect(202);
      await waitForCommit('2');
      assert.equal(await receipts.countDocuments(), 1);
      await report(reportTokenA).expect(200, reportBody('academy_001', '0', '0', '0', '0', '1'));
      const fresh = { ...refund, eventId: 'evt_refund_fresh' };
      await submit(tokenA, fresh).expect(202);
      await waitForCommit('3');
      assert.equal(await receipts.countDocuments(), 2);
      assert.deepEqual(await readCase(), original);
      assert.equal(await effects.countDocuments(), 0);
      await report(reportTokenA).expect(200, reportBody('academy_001', '0', '0', '0', '0', '1'));

      const otherAcademy = { ...purchase, tenantId: 'academy_002' };
      await submit(tokenB, otherAcademy).expect(202);
      await waitForCommit('4');
      await until('a reconciliation attempt after the other academy purchase', async () => {
        const current = await readCase();
        return !!current && current.updatedAt > original.updatedAt;
      });
      const pending = await readCase();
      assert.ok(pending?.nextAttemptAt);
      assert.equal(pending.status, 'pending');
      assert.equal(pending.reason, 'awaiting_purchase');
      assert.equal(await effects.countDocuments(), 0);
      await report(reportTokenA).expect(200, reportBody('academy_001', '0', '0', '0', '0', '1'));
      await report(reportTokenB).expect(200, reportBody('academy_002', '10000', '0', '10000', '0'));

      await app?.close();
      app = undefined;
      assert.deepEqual(await readCase(), pending);
      assert.deepEqual(await positions(), { next: '4', end: '4' });
      api = await start();
      await submit(tokenA, purchase).expect(202);
      await waitForCommit('5');
      await until('durable pending case applies after restart', async () => (await readCase())?.status === 'applied');
      const applied = await readCase();
      assert.deepEqual(applied?.kafka, original.kafka);
      assert.deepEqual(applied?.createdAt, original.createdAt);
      assert.equal(applied?.firstEventId, refund.eventId);
      assert.equal(applied?.nextAttemptAt, undefined);
      assert.deepEqual(await effects.find().toArray(), [{
        _id: caseId, canonical: original.canonical, refund: original.refund,
        firstEventId: original.firstEventId, kafka: original.kafka,
      }]);
      await report(reportTokenA).query({ tenantId: 'academy_001', source: 'payments' })
        .expect(200, reportBody('academy_001', '10000', '3000', '7000', '1'));
      await report(reportTokenB).expect(200, reportBody('academy_002', '10000', '0', '10000', '0'));
      await api.get('/v1/reports/confirmed-purchase-revenue').auth(reportTokenA, { type: 'bearer' }).expect(200, {
        metric: 'confirmed_purchase_revenue', tenantId: 'academy_001', source: 'payments', currency: 'USD',
        amountMinor: '10000', confirmedPurchaseCount: '1',
      });

      const historical = parsePurchaseEvent({
        ...purchase, eventId: 'evt_historical', payload: { ...purchase.payload, purchaseId: 'purchase_historical' },
      });
      const historicalReceipt: IntegrationRecord = {
        _id: eventKey(historical), canonical: JSON.stringify(historical), event: historical,
        kafka: { topic: 'financial.events.v1.historical', partition: 0, offset: '0' },
      };
      await receipts.insertOne(historicalReceipt);
      await report(reportTokenA).expect(200,
        reportBody('academy_001', '10000', '3000', '7000', '1', '0', 'historical_purchase_gap'));
      const held = {
        ...refund, eventId: 'evt_held',
        payload: { ...refund.payload, refundId: 'refund_held', purchaseId: historical.payload.purchaseId },
      };
      await submit(tokenA, held).expect(202);
      await waitForCommit('6');
      const heldCase = await cases.findOne({ 'refund.payload.refundId': 'refund_held' });
      assert.equal(heldCase?.status, 'coverage_review');
      assert.equal(heldCase?.reason, 'historical_purchase_receipt');
      assert.equal(heldCase?.nextAttemptAt, undefined);
      assert.deepEqual(await receipts.findOne({ _id: historicalReceipt._id }), historicalReceipt);
      await report(reportTokenA).expect(200,
        reportBody('academy_001', '10000', '3000', '7000', '1', '0', 'historical_purchase_gap', '1'));

      const large = {
        ...purchase, eventId: 'evt_large',
        payload: { ...purchase.payload, purchaseId: 'purchase_large', amountMinor: Number.MAX_SAFE_INTEGER },
      };
      await submit(tokenA, large).expect(202);
      await waitForCommit('7');
      const expanded = reportBody('academy_001', '9007199254750991', '3000', '9007199254747991',
        '1', '0', 'historical_purchase_gap', '1');
      await report(reportTokenA).expect(200, expanded);
      await report(reportTokenB).expect(200, reportBody('academy_002', '10000', '0', '10000', '0'));

      const prior = await receipts.find().sort({ _id: 1 }).toArray();
      await submit(tokenA, { ...fresh, eventId: 'evt_refund_conflict', payload: { ...refund.payload, amountMinor: 3100 } })
        .expect(202);
      await until('consumer stops at refund conflict', async () => (await api.get('/health/ready')).status === 503);
      assert.deepEqual(await positions(), { next: '7', end: '8' });
      assert.deepEqual(await receipts.find().sort({ _id: 1 }).toArray(), prior);
      assert.deepEqual(await readCase(), applied);
      assert.equal(await effects.countDocuments(), 1);
      await report(reportTokenA).expect(200, expanded);
      console.info('Refund reconciliation evidence', JSON.stringify({
        database, group, topic, originalRefund: original.kafka, netMinor: '7000', appliedRefundCount: '1', conflictNext: '7', brokerEnd: '8',
      }));
    } finally {
      try {
        await app?.close();
      } finally {
        await Promise.all([mongo.close(), admin.disconnect()]);
      }
    }
  });

test('applied refund count survives identical and fresh-ID redelivery', { timeout: 35_000 }, async () => {
  const settings = isolatedSettings();
  const { database, group, reportTokenA, tokenA, topic } = settings;
  assert.ok(reportTokenA);
  const admin = new Kafka({ brokers: settings.brokers, requestTimeout: 4000, retry: { retries: 1 } }).admin();
  const mongo = new MongoClient(settings.mongoUri, { serverSelectionTimeoutMS: 5000 });
  const effects = mongo.db(database).collection<RefundEffect>(REFUND_EFFECTS);
  const receipts = mongo.db(database).collection(INTEGRATION_RECORDS);
  let app: INestApplication | undefined;

  try {
    await admin.connect();
    assert.equal(await admin.createTopics({ topics: [{ topic, numPartitions: 1, replicationFactor: 1 }] }), true);
    app = await createApp(settings);
    await app.listen(0, settings.host);
    const api = request(await app.getUrl());
    await until('consumer readiness', async () => (await api.get('/health/ready')).status === 200);
    console.info('Applied refund redelivery fixture', JSON.stringify({ database, group, topic }));
    const submit = (body: object) => api.post('/v1/events').auth(tokenA, { type: 'bearer' }).send(body);
    const next = async () => (await admin.fetchOffsets({ groupId: group, topics: [topic] }))[0]?.partitions[0]?.offset;
    const waitForCommit = (offset: string) => until('commit ' + offset, async () => (await next()) === offset);
    const report = () => api.get(netPath).auth(reportTokenA, { type: 'bearer' })
      .expect(200, reportBody('academy_001', '10000', '3000', '7000', '1'));

    await submit(purchase).expect(202);
    await waitForCommit('1');
    await submit(refund).expect(202);
    await waitForCommit('2');
    const original = await effects.find().toArray();
    assert.equal(original.length, 1);
    assert.deepEqual(original[0]?.kafka, { topic, partition: 0, offset: '1' });
    await report();

    await submit(refund).expect(202);
    await waitForCommit('3');
    assert.equal(await receipts.countDocuments(), 2);
    assert.deepEqual(await effects.find().toArray(), original);
    await report();

    await submit({ ...refund, eventId: 'evt_refund_applied_fresh' }).expect(202);
    await waitForCommit('4');
    assert.equal(await receipts.countDocuments(), 3);
    assert.equal((await admin.fetchTopicOffsets(topic))[0]?.high, '4');
    assert.deepEqual(await effects.find().toArray(), original);
    await report();
    console.info('Applied refund redelivery evidence', JSON.stringify({
      database, group, topic, committedNext: '4', brokerEnd: '4', appliedRefundCount: '1',
    }));
  } finally {
    try {
      await app?.close();
    } finally {
      await Promise.all([mongo.close(), admin.disconnect()]);
    }
  }
});
