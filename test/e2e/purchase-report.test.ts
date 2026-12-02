import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { ConsoleLogger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Kafka } from 'kafkajs';
import { MongoClient } from 'mongodb';
import request from 'supertest';
import { AppModule, p2Config } from '../../src/app.module';
import { eventKey, parsePurchaseEvent, purchaseKey, type PurchaseEvent } from '../../src/events/purchase-event';
import {
  INTEGRATION_RECORDS, PURCHASE_EFFECTS, type IntegrationRecord, type PurchaseEffect,
} from '../../src/ledger/purchase-ledger';
import { isolatedSettings } from '../fixtures/isolated-settings';
import { purchase } from '../fixtures/purchase';

async function until(description: string, condition: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 10_000;
  do {
    if (await condition()) return;
    await delay(100);
  } while (Date.now() < deadline);
  throw new Error('Timed out waiting for ' + description);
}

test('confirmed purchase revenue is exact, scoped and stable across duplicates and conflicts',
  { timeout: 40_000 }, async () => {
    const settings = isolatedSettings();
    const { database, group, reportTokenA, reportTokenB, tokenA, tokenB, topic } = settings;
    assert.ok(reportTokenA && reportTokenB);
    const admin = new Kafka({ brokers: settings.brokers, requestTimeout: 4000, retry: { retries: 1 } }).admin();
    const mongo = new MongoClient(settings.mongoUri, { serverSelectionTimeoutMS: 5000 });
    const db = mongo.db(database);
    const records = db.collection<IntegrationRecord>(INTEGRATION_RECORDS);
    const effects = db.collection<PurchaseEffect>(PURCHASE_EFFECTS);
    let app: INestApplication | undefined;

    try {
      await admin.connect();
      assert.equal(await admin.createTopics({ topics: [{ topic, numPartitions: 1, replicationFactor: 1 }] }), true);
      const module = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(p2Config.KEY).useValue(settings).compile();
      app = module.createNestApplication({ logger: new ConsoleLogger({ logLevels: ['error', 'warn', 'log'] }) });
      await app.listen(0, settings.host);
      const api = request(await app.getUrl());
      const path = '/v1/reports/confirmed-purchase-revenue';
      const submit = (token: string, event: PurchaseEvent) =>
        api.post('/v1/events').auth(token, { type: 'bearer' }).send(event);
      const report = (token: string) => api.get(path).auth(token, { type: 'bearer' });
      const response = (tenantId: string, amountMinor: string, confirmedPurchaseCount: string) => ({
        metric: 'confirmed_purchase_revenue', tenantId, source: 'payments', currency: 'USD',
        amountMinor, confirmedPurchaseCount,
      });
      const commit = async () => (await admin.fetchOffsets({ groupId: group, topics: [topic] }))[0]?.partitions[0]?.offset;
      const waitForCommit = (position: string) => until('commit ' + position, async () => (await commit()) === position);

      await until('consumer readiness', async () => (await api.get('/health/ready')).status === 200);
      await api.get(path).expect(401);
      await report(tokenA).expect(401);
      await report(reportTokenA).query({ tenantId: 'academy_002' }).expect(403);
      await report(reportTokenA).query({ source: 'other' }).expect(403);
      await report(reportTokenB).query({ tenantId: 'academy_001' }).expect(403);
      await submit(reportTokenA, purchase).expect(401);
      assert.equal((await admin.fetchTopicOffsets(topic))[0]?.high, '0');
      await report(reportTokenA).expect(200, response('academy_001', '0', '0'));

      const first = parsePurchaseEvent(purchase);
      await submit(tokenA, purchase).expect(202);
      await waitForCommit('1');
      const firstReceipt = await records.findOne({ _id: eventKey(first) });
      const firstEffect = await effects.findOne({ _id: purchaseKey(first) });
      assert.ok(firstReceipt && firstEffect);
      assert.equal(await effects.countDocuments(), 1);
      await report(reportTokenA).query({ tenantId: 'academy_001', source: 'payments' })
        .expect(200, response('academy_001', '10000', '1'));
      await report(reportTokenB).expect(200, response('academy_002', '0', '0'));

      await submit(tokenA, purchase).expect(202);
      await waitForCommit('2');
      assert.deepEqual(await records.find().toArray(), [firstReceipt]);
      assert.deepEqual(await effects.find().toArray(), [firstEffect]);
      await report(reportTokenA).expect(200, response('academy_001', '10000', '1'));
      const duplicate = {
        ...first, eventId: 'evt_duplicate', occurredAt: '2026-12-01T10:00:00-05:00',
      };
      await submit(tokenA, duplicate).expect(202);
      await waitForCommit('3');
      assert.equal(await records.countDocuments(), 2);
      assert.equal((await records.findOne({ _id: eventKey(duplicate) }))?.event.occurredAt, first.occurredAt);
      assert.deepEqual(await effects.find().toArray(), [firstEffect]);
      await report(reportTokenA).expect(200, response('academy_001', '10000', '1'));

      const large = {
        ...first, eventId: 'evt_large',
        payload: { ...first.payload, purchaseId: 'purchase_large', amountMinor: Number.MAX_SAFE_INTEGER },
      };
      const academyB = { ...purchase, tenantId: 'academy_002', payload: { ...purchase.payload, amountMinor: 20000 } };
      await submit(tokenA, large).expect(202);
      await submit(tokenB, academyB).expect(202);
      await waitForCommit('5');
      const exact = response('academy_001', '9007199254750991', '2');
      const otherAcademy = response('academy_002', '20000', '1');
      await report(reportTokenA).expect(200, exact);
      await report(reportTokenA).expect(200, exact);
      await report(reportTokenB).expect(200, otherAcademy);
      const originalReceipts = await records.find().sort({ _id: 1 }).toArray();
      const originalEffects = await effects.find().sort({ _id: 1 }).toArray();
      assert.equal(originalReceipts.length, 4);
      assert.equal(originalEffects.length, 3);

      const conflict = { ...first, eventId: 'evt_conflict', payload: { ...first.payload, campaignId: 'another_campaign' } };
      const following = { ...first, eventId: 'evt_following', payload: { ...first.payload, purchaseId: 'purchase_following' } };
      await submit(tokenA, conflict).expect(202);
      await submit(tokenA, following).expect(202);
      await until('worker stopped at purchase conflict', async () => (await api.get('/health/ready')).status === 503);
      const held = await commit();
      const end = (await admin.fetchTopicOffsets(topic))[0]?.high;
      assert.equal(held, '5');
      assert.equal(end, '7');
      assert.deepEqual(await records.find().sort({ _id: 1 }).toArray(), originalReceipts);
      assert.deepEqual(await effects.find().sort({ _id: 1 }).toArray(), originalEffects);
      await report(reportTokenA).expect(200, exact);
      await report(reportTokenB).expect(200, otherAcademy);
      console.info('P2 purchase and report evidence', JSON.stringify({
        database, group, topic, initialMinor: '10000', duplicatesCommittedThrough: '3',
        exactMinor: exact.amountMinor, academyCount: exact.confirmedPurchaseCount,
        otherAcademyMinor: otherAcademy.amountMinor, otherAcademyCount: otherAcademy.confirmedPurchaseCount,
        purchaseConflictHeld: held, end,
      }));
    } finally {
      try {
        await app?.close();
      } finally {
        await Promise.all([mongo.close(), admin.disconnect()]);
      }
    }
  });
