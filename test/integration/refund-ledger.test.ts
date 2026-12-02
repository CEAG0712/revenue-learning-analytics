import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { MongoClient, MongoServerError } from 'mongodb';
import { parseFinancialEvent, refundKey } from '../../src/events/financial-event';
import { eventKey, parsePurchaseEvent, purchaseKey } from '../../src/events/purchase-event';
import { INTEGRATION_RECORDS, PURCHASE_EFFECTS, PurchaseLedger } from '../../src/ledger/purchase-ledger';
import {
  PURCHASE_FINANCIAL_STATES, REFUND_CASES, REFUND_EFFECTS,
  type PurchaseFinancialState, type RefundCase, type RefundEffect,
} from '../../src/ledger/refund-case';
import { isolatedSettings } from '../fixtures/isolated-settings';
import { purchase } from '../fixtures/purchase';
import { refund } from '../fixtures/refund';

test('separate clients serialize distinct refunds against the cumulative cap', { timeout: 25_000 }, async () => {
  const { database, mongoUri, topic } = isolatedSettings();
  const clientA = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 5000 });
  const clientB = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 5000 });
  const ledgerA = new PurchaseLedger(clientA, database);
  const ledgerB = new PurchaseLedger(clientB, database);
  const db = clientA.db(database);
  const receipts = db.collection<{ _id: string }>(INTEGRATION_RECORDS);
  const purchases = db.collection(PURCHASE_EFFECTS);
  const cases = db.collection<RefundCase>(REFUND_CASES);
  const effects = db.collection<RefundEffect>(REFUND_EFFECTS);
  const states = db.collection<PurchaseFinancialState>(PURCHASE_FINANCIAL_STATES);
  const confirmed = parsePurchaseEvent(purchase);
  const parsed = parseFinancialEvent(refund);
  assert.equal(parsed.eventType, 'refund.confirmed');
  const a = { ...parsed, payload: { ...parsed.payload, amountMinor: 6000 } };
  const b = { ...a, eventId: 'evt_refund_b', payload: { ...a.payload, refundId: 'refund_b' } };
  const position = (offset: number) => ({ topic, partition: 0, offset: String(offset) });

  const assertApplied = async (amount: string, count: string) =>
    assert.partialDeepStrictEqual(await ledgerA.netRevenue(confirmed), {
      appliedRefundAmountMinor: amount, appliedRefundCount: count,
    });

  try {
    await ledgerA.initialize();
    console.info('Refund cap fixture', JSON.stringify({ database, topic }));
    await ledgerA.persist(confirmed, position(0));
    const initialPurchases = await purchases.find().toArray();
    await Promise.all([ledgerA.persist(a, position(1)), ledgerB.persist(b, position(2))]);

    const raceCases = await cases.find().sort({ _id: 1 }).toArray();
    assert.deepEqual(raceCases.map(row => row.status).sort(), ['applied', 'rejected']);
    const rejected = raceCases.find(row => row.status === 'rejected');
    assert.equal(rejected?.reason, 'cumulative_refund_limit');
    const [winner] = await effects.find().toArray();
    assert.equal(await effects.countDocuments(), 1);
    assert.ok(winner);
    const winningEvent = winner.firstEventId === a.eventId ? a : b;
    assert.equal(winner._id, refundKey(winningEvent));
    assert.deepEqual(winner.kafka, position(winningEvent === a ? 1 : 2));
    assert.deepEqual(await states.find().toArray(), [{ _id: purchaseKey(confirmed), refundedMinor: 6000 }]);
    assert.equal(await receipts.countDocuments(), 3);
    const originalReceipts = await receipts.find().sort({ _id: 1 }).toArray();
    await assertApplied('6000', '1');

    await ledgerB.persist(winningEvent, position(3));
    assert.deepEqual(await receipts.find().sort({ _id: 1 }).toArray(), originalReceipts);
    await assertApplied('6000', '1');
    await ledgerB.persist({ ...winningEvent, eventId: 'evt_fresh_delivery' }, position(4));
    assert.equal(await receipts.countDocuments(), 4);
    assert.deepEqual(await cases.find().sort({ _id: 1 }).toArray(), raceCases);
    assert.deepEqual(await effects.find().toArray(), [winner]);
    await assertApplied('6000', '1');
    await assert.rejects(ledgerA.persist({
      ...winningEvent, eventId: 'evt_conflict', payload: { ...winningEvent.payload, amountMinor: 5999 },
    }, position(5)), { message: 'Conflicting immutable refund identity' });
    await assert.rejects(ledgerA.persist({ ...parsed, eventId: confirmed.eventId }, position(6)), {
      message: 'Conflicting immutable event identity',
    });
    assert.equal(await receipts.countDocuments(), 4);

    const exact = { ...parsed, eventId: 'evt_exact', payload: { ...parsed.payload, refundId: 'refund_exact', amountMinor: 4000 } };
    const over = { ...parsed, eventId: 'evt_over', payload: { ...parsed.payload, refundId: 'refund_over', amountMinor: 1 } };
    await ledgerB.persist(exact, position(7));
    await assertApplied('10000', '2');
    await ledgerA.persist(over, position(8));
    assert.equal((await cases.findOne({ _id: refundKey(exact) }))?.status, 'applied');
    assert.equal((await cases.findOne({ _id: refundKey(over) }))?.status, 'rejected');
    assert.ok(await receipts.findOne({ _id: eventKey(over) }));
    assert.equal(await effects.countDocuments(), 2);
    assert.deepEqual(await states.find().toArray(), [{ _id: purchaseKey(confirmed), refundedMinor: 10000 }]);
    assert.deepEqual(await purchases.find().toArray(), initialPurchases);
    await assertApplied('10000', '2');
    console.info('Refund cap evidence', JSON.stringify({
      database, concurrentRefunds: [6000, 6000], appliedFromRace: 6000, finalApplied: 10000,
    }));
  } finally {
    await Promise.all([clientA.close(), clientB.close()]);
  }
});

test('failed receipt insert rolls back the refund case, effect and amount', { timeout: 20_000 }, async () => {
  const { database, mongoUri, topic } = isolatedSettings();
  const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 5000 });
  const ledger = new PurchaseLedger(client, database);
  const db = client.db(database);
  try {
    await db.createCollection(INTEGRATION_RECORDS, { validator: { 'event.eventType': 'purchase.confirmed' } });
    await ledger.initialize();
    console.info('Refund rollback fixture', JSON.stringify({ database, topic }));
    const confirmed = parsePurchaseEvent(purchase);
    await ledger.persist(confirmed, { topic, partition: 0, offset: '0' });
    await assert.rejects(ledger.persist(parseFinancialEvent(refund), { topic, partition: 0, offset: '1' }),
      error => error instanceof MongoServerError && error.code === 121);
    assert.equal(await db.collection(INTEGRATION_RECORDS).countDocuments(), 1);
    for (const name of [REFUND_CASES, REFUND_EFFECTS, PURCHASE_FINANCIAL_STATES]) {
      assert.equal(await db.collection(name).countDocuments(), 0);
    }
    assert.partialDeepStrictEqual(await ledger.netRevenue(confirmed), {
      appliedRefundAmountMinor: '0', appliedRefundCount: '0',
    });
  } finally {
    await client.close();
  }
});

test('concurrent arrival and reconciliation preserve pending provenance and the cap', { timeout: 25_000 }, async () => {
  const { database, mongoUri, topic } = isolatedSettings();
  const clientA = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 5000 });
  const clientB = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 5000 });
  const ledgerA = new PurchaseLedger(clientA, database);
  const ledgerB = new PurchaseLedger(clientB, database);
  const db = clientA.db(database);
  const cases = db.collection<RefundCase>(REFUND_CASES);
  const effects = db.collection<RefundEffect>(REFUND_EFFECTS);
  const states = db.collection<PurchaseFinancialState>(PURCHASE_FINANCIAL_STATES);
  const parsed = parseFinancialEvent(refund);
  assert.equal(parsed.eventType, 'refund.confirmed');
  const confirmed = parsePurchaseEvent(purchase);
  const later = {
    ...parsed, eventId: 'evt_later', payload: { ...parsed.payload, refundId: 'refund_later', amountMinor: 6000 },
  };
  const position = (offset: number) => ({ topic, partition: 0, offset: String(offset) });

  try {
    await ledgerA.initialize();
    console.info('Concurrent reconciliation fixture', JSON.stringify({ database, topic }));
    await ledgerA.persist(parsed, position(0));
    const pending = await cases.findOne({ _id: refundKey(parsed) });
    assert.equal(pending?.status, 'pending');
    assert.ok(pending?.nextAttemptAt);
    await Promise.all([ledgerA.persist(confirmed, position(1)), ledgerB.persist(later, position(2))]);
    const due = await cases.find({ status: 'pending' }).toArray();
    const latest = Math.max(...due.map(row => row.nextAttemptAt?.getTime() ?? 0));
    await delay(Math.max(0, latest - Date.now()) + 100);
    assert.deepEqual(await Promise.all([
      ledgerA.reconcileDue(() => true), ledgerB.reconcileDue(() => true),
    ]), [0, 0]);
    const finished = await cases.find().toArray();
    assert.equal(finished.length, 2);
    assert.ok(finished.every(row => row.status === 'applied'));
    const original = finished.find(row => row._id === pending._id);
    assert.deepEqual(original?.createdAt, pending.createdAt);
    assert.deepEqual(original?.kafka, position(0));
    assert.equal(original?.firstEventId, parsed.eventId);
    assert.equal(await effects.countDocuments(), 2);
    assert.deepEqual(await states.find().toArray(), [{ _id: purchaseKey(confirmed), refundedMinor: 9000 }]);
    assert.equal(await db.collection(INTEGRATION_RECORDS).countDocuments(), 3);
    assert.partialDeepStrictEqual(await ledgerA.netRevenue(confirmed), {
      appliedRefundAmountMinor: '9000', appliedRefundCount: '2',
    });
    console.info('Concurrent reconciliation evidence', JSON.stringify({ database, totalApplied: 9000 }));
  } finally {
    await Promise.all([clientA.close(), clientB.close()]);
  }
});
