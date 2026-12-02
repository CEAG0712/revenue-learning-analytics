import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MongoClient, MongoServerError } from 'mongodb';
import { eventKey, parsePurchaseEvent, purchaseKey } from '../../src/events/purchase-event';
import {
  INTEGRATION_RECORDS, PURCHASE_EFFECTS, PurchaseLedger, PurchaseLedgerConflict,
  type IntegrationRecord, type PurchaseEffect,
} from '../../src/ledger/purchase-ledger';
import { isolatedSettings } from '../fixtures/isolated-settings';
import { purchase } from '../fixtures/purchase';

test('concurrent transactions preserve one purchase and all matching receipts', { timeout: 25_000 }, async () => {
  const { database, mongoUri, topic } = isolatedSettings();
  const clients = [0, 1, 2].map(() => new MongoClient(mongoUri, { serverSelectionTimeoutMS: 5000 }));
  const [first, second, third] = clients.map(client => new PurchaseLedger(client, database));
  assert.ok(first && second && third);
  const [client] = clients;
  assert.ok(client);
  const db = client.db(database);
  const original = parsePurchaseEvent(purchase);
  const duplicate = { ...original, eventId: 'evt_duplicate' };
  const position = { topic, partition: 0, offset: '0' };
  try {
    await first.initialize();
    await Promise.all([
      first.persist(original, position),
      second.persist(original, { ...position, offset: '1' }),
      third.persist(duplicate, { ...position, offset: '2' }),
    ]);
    const receipts = await db.collection<IntegrationRecord>(INTEGRATION_RECORDS).find().toArray();
    assert.deepEqual(receipts.map(receipt => receipt._id).sort(), [eventKey(original), eventKey(duplicate)].sort());
    const effects = await db.collection<PurchaseEffect>(PURCHASE_EFFECTS).find().toArray();
    assert.equal(effects.length, 1);
    const [effect] = effects;
    assert.ok(effect);
    assert.equal(effect._id, purchaseKey(original));
    assert.deepEqual(effect.purchase.payload, original.payload);
    assert.equal(effect.purchase.occurredAt, original.occurredAt);
    assert.deepEqual(effect.kafka, receipts.find(receipt => receipt.event.eventId === effect.firstEventId)?.kafka);
    assert.deepEqual(await first.confirmedTotal(original), {
      amountMinor: '10000', confirmedPurchaseCount: '1',
    });
    console.info('Concurrent ledger evidence', JSON.stringify({
      database, attempts: 3, receipts: receipts.length, effects: effects.length, originalPosition: effect.kafka,
    }));
  } finally {
    await Promise.all(clients.map(client => client.close()));
  }
});

test('an effect write rejected by MongoDB rolls back the preceding receipt insert', { timeout: 20_000 }, async () => {
  const { database, mongoUri, topic } = isolatedSettings();
  const client = new MongoClient(mongoUri, { monitorCommands: true, serverSelectionTimeoutMS: 5000 });
  const ledger = new PurchaseLedger(client, database);
  const db = client.db(database);
  const event = parsePurchaseEvent(purchase);
  const receiptCommands = new Set<number>();
  let insertedInTransaction = false;
  client.on('commandStarted', ({ commandName, command, requestId }) => {
    if (commandName === 'insert' && command.insert === INTEGRATION_RECORDS && command.autocommit === false) {
      receiptCommands.add(requestId);
    }
  });
  client.on('commandSucceeded', ({ requestId, reply }) => {
    if (receiptCommands.delete(requestId) && reply && typeof reply === 'object' &&
        'n' in reply && reply.n === 1 && !('writeErrors' in reply)) {
      insertedInTransaction = true;
    }
  });

  try {
    await db.createCollection(PURCHASE_EFFECTS, {
      validator: { 'purchase.payload.amountMinor': { $ne: event.payload.amountMinor } },
    });
    await ledger.initialize();
    await assert.rejects(ledger.persist(event, { topic, partition: 0, offset: '0' }),
      error => error instanceof MongoServerError && error.code === 121);
    assert.equal(insertedInTransaction, true);
    assert.equal(await db.collection(INTEGRATION_RECORDS).countDocuments(), 0);
    assert.equal(await db.collection(PURCHASE_EFFECTS).countDocuments(), 0);
    console.info('Ledger rollback evidence', JSON.stringify({
      database, writeError: 121, insertedInTransaction, receiptsAfterAbort: 0, effectsAfterAbort: 0,
    }));
  } finally {
    await client.close();
  }
});

test('a legacy receipt never silently creates ledger coverage', { timeout: 20_000 }, async () => {
  const { database, mongoUri, topic } = isolatedSettings();
  const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 5000 });
  const ledger = new PurchaseLedger(client, database);
  const db = client.db(database);
  const oldEvent = parsePurchaseEvent(purchase);
  const kafka = { topic, partition: 0, offset: '0' };
  const oldReceipt = { _id: eventKey(oldEvent), canonical: JSON.stringify(oldEvent), event: oldEvent, kafka };
  const records = db.collection<IntegrationRecord>(INTEGRATION_RECORDS);

  try {
    await records.insertOne(oldReceipt);
    await ledger.initialize();
    for (const candidate of [oldEvent, { ...oldEvent, eventId: 'evt_new_delivery' }]) {
      await assert.rejects(ledger.persist(candidate, { ...kafka, offset: '1' }), {
        name: PurchaseLedgerConflict.name,
        message: 'Existing purchase receipt requires ledger coverage review',
      });
    }
    assert.deepEqual(await records.find().toArray(), [oldReceipt]);
    assert.equal(await db.collection(PURCHASE_EFFECTS).countDocuments(), 0);
    assert.deepEqual(await ledger.confirmedTotal(oldEvent), {
      amountMinor: '0', confirmedPurchaseCount: '0',
    });
    console.info('Historical coverage evidence', JSON.stringify({ database, originalReceipts: 1, effects: 0 }));
  } finally {
    await client.close();
  }
});
