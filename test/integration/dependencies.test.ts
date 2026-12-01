import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Kafka } from 'kafkajs';
import { MongoClient } from 'mongodb';
import { isolatedSettings } from '../fixtures/isolated-settings';

test('host Kafka metadata exposes the intended listener and three partitions', { timeout: 20_000 }, async () => {
  const settings = isolatedSettings();
  const admin = new Kafka({ brokers: settings.brokers, requestTimeout: 4000, retry: { retries: 1 } }).admin();
  try {
    await admin.connect();
    const cluster = await admin.describeCluster();
    assert.deepEqual(cluster.brokers.map(({ host, port }) => ({ host, port })), [{ host: '127.0.0.1', port: 19092 }]);
    const { topics } = await admin.fetchTopicMetadata({ topics: ['financial.events.v1'] });
    assert.equal(topics.length, 1);
    assert.equal(topics[0]?.partitions.length, 3);
    for (const partition of topics[0]?.partitions ?? []) {
      assert.equal(partition.replicas.length, 1);
      assert.equal(partition.isr.length, 1);
    }
    console.info('Kafka metadata', JSON.stringify({ cluster, topics }));
  } finally {
    await admin.disconnect();
  }
});

test('MongoDB 7.0.48 primary commits and aborts isolated multi-document transactions', { timeout: 20_000 }, async () => {
  const settings = isolatedSettings();
  const mongo = new MongoClient(settings.mongoUri, { serverSelectionTimeoutMS: 5000, socketTimeoutMS: 5000 });
  const db = mongo.db(settings.database);
  try {
    const hello = await mongo.db('admin').command({ hello: 1 });
    const build = await mongo.db('admin').command({ buildInfo: 1 });
    assert.equal(hello.setName, 'rs0');
    assert.equal(hello.isWritablePrimary, true);
    assert.equal(build.version, '7.0.48');

    const purchases = await db.createCollection<{ _id: string }>('purchase_probe');
    const ledger = await db.createCollection<{ _id: string }>('ledger_probe');
    await mongo.withSession(async (session) => {
      const transactionOptions = { writeConcern: { w: 'majority' as const, journal: true } };
      await session.withTransaction(async () => {
        await purchases.insertOne({ _id: 'committed' }, { session });
        await ledger.insertOne({ _id: 'committed' }, { session });
      }, transactionOptions);

      session.startTransaction(transactionOptions);
      try {
        await purchases.insertOne({ _id: 'aborted' }, { session });
        await ledger.insertOne({ _id: 'aborted' }, { session });
      } finally {
        await session.abortTransaction();
      }
    });
    assert.deepEqual(await purchases.find().toArray(), [{ _id: 'committed' }]);
    assert.deepEqual(await ledger.find().toArray(), [{ _id: 'committed' }]);
    console.info('MongoDB transaction probe', JSON.stringify({
      server: build.version, set: hello.setName, database: settings.database,
      committedDocuments: 2, abortedDocumentsVisible: 0,
    }));
  } finally {
    await mongo.close();
  }
});
