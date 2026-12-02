import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { ConsoleLogger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Kafka, Partitioners } from 'kafkajs';
import { MongoClient } from 'mongodb';
import request from 'supertest';
import { AppModule, p2Config } from '../../src/app.module';
import { purchaseKey, type PurchaseEvent } from '../../src/events/purchase-event';
import { PURCHASE_EFFECTS, type PurchaseEffect } from '../../src/ledger/purchase-ledger';
import { INTEGRATION_RECORDS, type IntegrationRecord } from '../../src/messaging/financial-pipeline';
import { isolatedSettings } from '../fixtures/isolated-settings';
import { purchase } from '../fixtures/purchase';

async function until<T>(description: string, read: () => Promise<T | undefined>): Promise<T> {
  const deadline = Date.now() + 8_000;
  do {
    const result = await read();
    if (result !== undefined) return result;
    await delay(100);
  } while (Date.now() < deadline);
  throw new Error('Timed out waiting for ' + description);
}

class ProcessingLogger extends ConsoleLogger {
  readonly processing: unknown[] = [];

  override log(message: unknown, ...optionalParams: unknown[]): void {
    if (message && typeof message === 'object' && 'action' in message &&
        (message.action === 'integration_record_durable' || message.action === 'processing_offset_committed')) {
      this.processing.push(message);
    }
    super.log(message, ...optionalParams);
  }
}

for (const [length, admit, processHistorical] of [
  [0, false, false],
  [1, true, true],
  [32, true, true],
  [33, false, true],
  [64, false, true],
  [65, false, false],
] as const) {
  test('C01 purchase campaign length ' + length, { timeout: 35_000 }, async () => {
    const settings = isolatedSettings();
    const { topic, group, database } = settings;
    const kafka = new Kafka({ brokers: settings.brokers, requestTimeout: 4000, retry: { retries: 1 } });
    const admin = kafka.admin();
    const producer = kafka.producer({
      allowAutoTopicCreation: false, createPartitioner: Partitioners.DefaultPartitioner,
    });
    const mongo = new MongoClient(settings.mongoUri, { serverSelectionTimeoutMS: 5000, socketTimeoutMS: 5000 });
    const records = mongo.db(database).collection<IntegrationRecord>(INTEGRATION_RECORDS);
    const effects = mongo.db(database).collection<PurchaseEffect>(PURCHASE_EFFECTS);
    const http: PurchaseEvent = {
      ...purchase,
      eventId: 'evt_http_' + length,
      occurredAt: '2026-12-01T15:00:00.000Z',
      payload: { ...purchase.payload, campaignId: 'aB_9-'.repeat(13).slice(0, length) },
    };
    const seed = admit ? http : { ...http, eventId: 'evt_seed_' + length, payload: purchase.payload };
    const historical = {
      ...http,
      eventId: 'evt_historical_' + length,
      // Isolate the wire-format check from the immutable purchase conflict rule.
      payload: { ...http.payload, purchaseId: 'purchase_003' },
    };
    const following = {
      ...seed,
      eventId: 'evt_following_' + length,
      // This different purchase also routes to partition 0 in the three-partition fixture.
      payload: { ...seed.payload, purchaseId: 'purchase_002' },
    };
    const expectedRecord = (event: PurchaseEvent, offset: string): IntegrationRecord => ({
      _id: JSON.stringify(['academy_001', 'payments', event.eventId]),
      canonical: JSON.stringify(event), event, kafka: { topic, partition: 0, offset },
    });
    let app: INestApplication | undefined;

    try {
      await admin.connect();
      assert.equal(await admin.createTopics({ topics: [{ topic, numPartitions: 3, replicationFactor: 1 }] }), true);
      const module = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(p2Config.KEY).useValue(settings).compile();
      app = module.createNestApplication();
      const logger = new ProcessingLogger({ logLevels: ['error', 'warn', 'log'] });
      app.useLogger(logger);
      await app.listen(0, settings.host);

      const api = request(await app.getUrl());
      const submit = (event: PurchaseEvent) =>
        api.post('/v1/events').auth(settings.tokenA, { type: 'bearer' }).send(event);
      const readiness = async () => (await api.get('/health/ready')).status;
      const readPositions = async () => (await admin.fetchTopicOffsets(topic)).sort((a, b) => a.partition - b.partition);
      const readCommits = async () => {
        const [offsets] = await admin.fetchOffsets({ groupId: group, topics: [topic] });
        assert.ok(offsets);
        return offsets.partitions.sort((a, b) => a.partition - b.partition).map(({ offset }) => offset);
      };
      await until('initial readiness', async () => await readiness() === 200 ? 200 : undefined);
      const before = await readPositions();
      assert.deepEqual(before.map(({ low, high }) => [low, high]), [['0', '0'], ['0', '0'], ['0', '0']]);
      assert.deepEqual(await readCommits(), ['-1', '-1', '-1']);

      const response = await submit(http).expect(admit ? 202 : 400);
      const afterHttp = await readPositions();
      if (!admit) {
        assert.deepEqual(afterHttp, before);
        assert.deepEqual(await readCommits(), ['-1', '-1', '-1']);
        assert.equal(await records.countDocuments(), 0);
        assert.equal(await readiness(), 200);
        await submit(seed).expect(202, { status: 'admitted', eventId: seed.eventId });
      } else {
        assert.deepEqual(response.body, { status: 'admitted', eventId: http.eventId });
        assert.deepEqual(afterHttp.map(({ high }) => high), ['1', '0', '0']);
      }
      await until('seed commit 1', async () => (await readCommits())[0] === '1' ? '1' : undefined);
      assert.deepEqual(await records.find().toArray(), [expectedRecord(seed, '0')]);

      await producer.connect();
      const [ack] = await producer.send({
        topic, acks: -1,
        messages: [historical, following].map(event => ({ key: purchaseKey(event), value: JSON.stringify(event) })),
      });
      assert.ok(ack);
      assert.deepEqual([ack.partition, ack.errorCode, ack.baseOffset], [0, 0, '1']);

      await until('worker outcome for version 1 record', async () => {
        if (await readiness() === 503) return 'stopped';
        if ((await readCommits())[0] === '3') return 'committed';
      });
      const readyAfter = await readiness();
      const after = await readPositions();
      const commits = await readCommits();
      const stored = await records.find().sort({ 'kafka.offset': 1 }).toArray();
      console.info('C01 evidence', JSON.stringify({
        length, topic, group, database, status: response.status, readyAfter,
        before, afterHttp, after, commits, ack, historical, following, stored, processing: logger.processing,
      }));

      assert.equal(readyAfter, processHistorical ? 200 : 503, 'readiness after historical purchase and following record');
      assert.deepEqual(after.map(({ low, high }) => [low, high]), [['0', '3'], ['0', '0'], ['0', '0']]);
      assert.deepEqual(commits, [processHistorical ? '3' : '1', '-1', '-1']);
      const events = processHistorical ? [seed, historical, following] : [seed];
      assert.deepEqual(stored, events.map((event, index) => expectedRecord(event, String(index))));
      const storedEffects = await effects.find().sort({ 'kafka.offset': 1 }).toArray();
      assert.deepEqual(storedEffects.map(({ _id, purchase: fields, firstEventId }) =>
        [_id, fields.payload.campaignId, firstEventId]),
      events.map(event => [purchaseKey(event), event.payload.campaignId, event.eventId]));
      assert.deepEqual(logger.processing, events.flatMap(({ eventId }, index) => [
        { action: 'integration_record_durable', eventId, topic, partition: 0, offset: String(index) },
        { action: 'processing_offset_committed', topic, partition: 0, nextOffset: String(index + 1) },
      ]));
    } finally {
      try {
        await app?.close();
      } finally {
        await Promise.all([producer.disconnect(), mongo.close(), admin.disconnect()]);
      }
    }
  });
}
