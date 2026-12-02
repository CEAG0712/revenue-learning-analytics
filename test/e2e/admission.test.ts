import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConsoleLogger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { setTimeout as delay } from 'node:timers/promises';
import { Kafka, type Admin } from 'kafkajs';
import { MongoClient } from 'mongodb';
import request from 'supertest';
import { AppModule, p2Config } from '../../src/app.module';
import { eventKey, parsePurchaseEvent, purchaseKey } from '../../src/events/purchase-event';
import { PURCHASE_EFFECTS, type PurchaseEffect } from '../../src/ledger/purchase-ledger';
import { INTEGRATION_RECORDS, type IntegrationRecord } from '../../src/messaging/financial-pipeline';
import { isolatedSettings } from '../fixtures/isolated-settings';
import { purchase } from '../fixtures/purchase';

async function until<T>(description: string, read: () => Promise<T | undefined>): Promise<T> {
  const deadline = Date.now() + 10_000;
  do {
    const result = await read();
    if (result !== undefined) return result;
    await delay(100);
  } while (Date.now() < deadline);
  throw new Error('Timed out waiting for ' + description);
}

test('authorized admission reaches Kafka, MongoDB and the committed processing position', { timeout: 40_000 }, async () => {
  const settings = isolatedSettings();
  const admin: Admin = new Kafka({ brokers: settings.brokers, requestTimeout: 4000, retry: { retries: 1 } }).admin();
  const mongo = new MongoClient(settings.mongoUri, { serverSelectionTimeoutMS: 5000, socketTimeoutMS: 5000 });
  const readPositions = async () =>
    (await admin.fetchTopicOffsets(settings.topic)).sort((a, b) => a.partition - b.partition);
  let app: INestApplication | undefined;

  try {
    await admin.connect();
    await admin.createTopics({
      topics: [{ topic: settings.topic, numPartitions: 3, replicationFactor: 1 }],
    });
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(p2Config.KEY).useValue(settings).compile();
    app = module.createNestApplication({ logger: ['error', 'warn', 'log'] });
    app.useLogger(new ConsoleLogger({ logLevels: ['error', 'warn', 'log'] }));
    await app.listen(0, '127.0.0.1');

    const api = request(await app.getUrl());
    await until('consumer readiness', async () => {
      const response = await api.get('/health/ready');
      return response.status === 200 ? true : undefined;
    });

    const offsetsBefore = await readPositions();
    await api.post('/v1/events').send(purchase).expect(401);
    await api.post('/v1/events').auth(settings.tokenB, { type: 'bearer' }).send(purchase).expect(403);
    await api.post('/v1/events').auth(settings.tokenA, { type: 'bearer' })
      .send({ ...purchase, payload: { ...purchase.payload, amountMinor: -100 } }).expect(400);
    await api.post('/v1/events').auth(settings.tokenA, { type: 'bearer' })
      .send({ ...purchase, payload: { ...purchase.payload, campaignId: 'A'.repeat(33) } }).expect(400);
    const offsetsAfterRejections = await readPositions();
    assert.deepEqual(offsetsAfterRejections, offsetsBefore);

    const boundaryPurchase = { ...purchase, payload: { ...purchase.payload, campaignId: 'A'.repeat(32) } };
    const event = parsePurchaseEvent(boundaryPurchase);
    const records = mongo.db(settings.database).collection<IntegrationRecord>(INTEGRATION_RECORDS);
    assert.equal(await records.countDocuments(), 0);
    await api.post('/v1/events').auth(settings.tokenA, { type: 'bearer' }).send(boundaryPurchase)
      .expect(202, { status: 'admitted', eventId: purchase.eventId });

    const record = await until('MongoDB integration record', async () =>
      (await records.findOne({ _id: eventKey(event) })) ?? undefined,
    );
    assert.deepEqual(record.event, event);
    assert.equal(record.canonical, JSON.stringify(event));
    assert.equal(record.kafka.topic, settings.topic);
    assert.equal(await records.countDocuments(), 1);
    const effects = mongo.db(settings.database).collection<PurchaseEffect>(PURCHASE_EFFECTS);
    const originalEffect = await effects.findOne({ _id: purchaseKey(event) });
    const { eventId, ...businessFields } = event;
    assert.deepEqual(originalEffect, {
      _id: purchaseKey(event), purchase: businessFields,
      canonical: JSON.stringify(businessFields), firstEventId: eventId, kafka: record.kafka,
    });

    const nextOffset = (BigInt(record.kafka.offset) + 1n).toString();
    const committed = await until('Kafka committed next offset', async () => {
      const result = await admin.fetchOffsets({ groupId: settings.group, topics: [settings.topic] });
      return result[0]?.partitions.find(({ partition, offset }) =>
        partition === record.kafka.partition && offset === nextOffset,
      );
    });
    const offsetsAfter = await readPositions();
    assert.equal(offsetsAfter.find(({ partition }) => partition === record.kafka.partition)?.high, nextOffset);
    console.info('P2 end-to-end evidence', JSON.stringify({
      event: record.event, kafka: record.kafka, committed, group: settings.group, database: settings.database,
      offsetsBefore, offsetsAfterRejections, offsetsAfter,
      http: { missingCredential: 401, otherAcademy: 403, invalidAmount: 400, campaign33: 400, campaign32: 202 },
    }));

    const conflict = { ...boundaryPurchase, payload: { ...boundaryPurchase.payload, amountMinor: 10001 } };
    const following = { ...boundaryPurchase, eventId: 'evt_following' };
    await api.post('/v1/events').auth(settings.tokenA, { type: 'bearer' }).send(conflict).expect(202);
    await api.post('/v1/events').auth(settings.tokenA, { type: 'bearer' }).send(following).expect(202);
    await until('consumer stop after an unfinished record', async () => {
      const response = await api.get('/health/ready');
      return response.status === 503 ? true : undefined;
    });

    const samePartition = await admin.fetchOffsets({ groupId: settings.group, topics: [settings.topic] });
    const retained = samePartition[0]?.partitions.find(({ partition }) => partition === record.kafka.partition);
    const latest = (await admin.fetchTopicOffsets(settings.topic))
      .find(({ partition }) => partition === record.kafka.partition);
    assert.equal(retained?.offset, nextOffset);
    assert.equal(latest?.high, (BigInt(nextOffset) + 2n).toString());
    assert.deepEqual(await records.find().toArray(), [record]);
    assert.deepEqual(await effects.find().toArray(), [originalEffect]);
    console.info('P2 unfinished-record evidence', JSON.stringify({
      partition: record.kafka.partition, committed: retained?.offset, high: latest?.high,
      group: settings.group, database: settings.database,
    }));
  } finally {
    try {
      await app?.close();
    } finally {
      await Promise.all([mongo.close(), admin.disconnect()]);
    }
  }
});
