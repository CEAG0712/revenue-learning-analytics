import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { Kafka } from 'kafkajs';
import { MongoClient } from 'mongodb';
import request from 'supertest';
import type { Settings } from '../../src/config/settings';
import { eventKey, parsePurchaseEvent, purchaseKey } from '../../src/events/purchase-event';
import {
  INTEGRATION_RECORDS, PURCHASE_EFFECTS, type IntegrationRecord, type PurchaseEffect,
} from '../../src/ledger/purchase-ledger';
import { isolatedSettings } from '../fixtures/isolated-settings';
import { purchase } from '../fixtures/purchase';

async function until(description: string, condition: () => Promise<boolean>, timeout = 15_000): Promise<void> {
  const deadline = Date.now() + timeout;
  do {
    if (await condition()) return;
    await delay(100);
  } while (Date.now() < deadline);
  throw new Error('Timed out waiting for ' + description);
}

function startWorker(settings: Settings, blockTarget: boolean) {
  const child = fork(join(__dirname, '../fixtures/recovery-worker.js'), [], { execArgv: [] });
  let url: string | undefined;
  let targetPosition: unknown;
  let terminated = false;
  const exit = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      terminated = true;
      resolve({ code, signal });
    });
  });
  void exit.catch(() => {});
  child.on('message', (message: { phase: string; url?: string; position?: unknown }) => {
    if (message.phase === 'listening') url = message.url;
    if (message.phase === 'target') targetPosition = message.position;
  });
  child.send({ settings, blockTarget });

  return {
    async api() {
      await until('child HTTP startup', async () => {
        assert.equal(terminated, false, 'worker terminated before startup');
        return url !== undefined;
      }, blockTarget ? 15_000 : 55_000);
      assert.ok(url);
      return request(url);
    },
    async target() {
      await until('post-persistence barrier', async () => {
        assert.equal(terminated, false, 'worker terminated before observing offset 1');
        return targetPosition !== undefined;
      });
      return targetPosition;
    },
    async stop(signal: NodeJS.Signals) {
      if (!terminated) assert.equal(child.kill(signal), true);
      return exit;
    },
  };
}

test('AC7 naturally redelivers an interrupted confirmed purchase', { timeout: 105_000 }, async () => {
  const settings = isolatedSettings();
  const { group, topic, database, tokenA, reportTokenA } = settings;
  assert.ok(reportTokenA);
  const admin = new Kafka({ brokers: settings.brokers, requestTimeout: 4000, retry: { retries: 1 } }).admin();
  const mongo = new MongoClient(settings.mongoUri, { serverSelectionTimeoutMS: 5000 });
  const records = mongo.db(database).collection<IntegrationRecord>(INTEGRATION_RECORDS);
  const effects = mongo.db(database).collection<PurchaseEffect>(PURCHASE_EFFECTS);
  const documents = async () => ({
    receipts: await records.find().sort({ _id: 1 }).toArray(),
    effects: await effects.find().sort({ _id: 1 }).toArray(),
  });
  const positions = async () => ({
    next: (await admin.fetchOffsets({ groupId: group, topics: [topic] }))[0]?.partitions[0]?.offset,
    end: (await admin.fetchTopicOffsets(topic))[0]?.high,
  });
  const seed = parsePurchaseEvent({
    ...purchase, eventId: 'evt_seed', payload: { ...purchase.payload, purchaseId: 'purchase_seed', amountMinor: 100 },
  });
  const target = parsePurchaseEvent(purchase);
  const seedPosition = { topic, partition: 0, offset: '0' };
  const targetPosition = { topic, partition: 0, offset: '1' };
  let worker: ReturnType<typeof startWorker> | undefined;

  try {
    await admin.connect();
    assert.equal(await admin.createTopics({ topics: [{ topic, numPartitions: 1, replicationFactor: 1 }] }), true);
    worker = startWorker(settings, true);
    const api = await worker.api();
    await until('initial group assignment', async () => (await api.get('/health/ready')).status === 200);
    const submit = (event: typeof seed) => api.post('/v1/events').auth(tokenA, { type: 'bearer' }).send(event);
    await submit(seed).expect(202);
    await until('seed commit', async () => (await positions()).next === '1');
    assert.deepEqual(await positions(), { next: '1', end: '1' });

    await submit(target).expect(202);
    assert.deepEqual(await worker.target(), targetPosition);
    assert.deepEqual(await positions(), { next: '1', end: '2' });
    const original = await documents();
    assert.equal(original.receipts.length, 2);
    assert.equal(original.effects.length, 2);
    for (const [event, kafka] of [[seed, seedPosition], [target, targetPosition]] as const) {
      const { eventId, ...confirmedPurchase } = event;
      assert.deepEqual(original.receipts.find(row => row._id === eventKey(event)), {
        _id: eventKey(event), canonical: JSON.stringify(event), event, kafka,
      });
      assert.deepEqual(original.effects.find(row => row._id === purchaseKey(event)), {
        _id: purchaseKey(event), canonical: JSON.stringify(confirmedPurchase), purchase: confirmedPurchase,
        firstEventId: eventId, kafka,
      });
    }
    assert.deepEqual(await worker.stop('SIGKILL'), { code: null, signal: 'SIGKILL' });
    assert.deepEqual(await positions(), { next: '1', end: '2' });
    assert.deepEqual(await documents(), original);

    worker = startWorker(settings, false);
    const replacement = await worker.api();
    assert.deepEqual(await worker.target(), targetPosition);
    await until('replacement group assignment', async () => (await replacement.get('/health/ready')).status === 200);
    await until('natural redelivery commit', async () => (await positions()).next === '2');
    assert.deepEqual(await positions(), { next: '2', end: '2' });
    assert.deepEqual(await documents(), original);
    await replacement.get('/v1/reports/confirmed-purchase-revenue').auth(reportTokenA, { type: 'bearer' })
      .expect(200, {
        metric: 'confirmed_purchase_revenue', tenantId: target.tenantId, source: target.source,
        currency: 'USD', amountMinor: '10100', confirmedPurchaseCount: '2',
      });
    await worker.stop('SIGTERM');
    console.info('AC7 natural redelivery evidence', JSON.stringify({ group, topic, database, seedPosition, targetPosition }));
  } finally {
    try {
      await worker?.stop('SIGKILL');
    } finally {
      await Promise.all([admin.disconnect(), mongo.close()]);
    }
  }
});
