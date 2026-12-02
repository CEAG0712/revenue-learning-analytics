import { MongoClient, MongoServerError, type ClientSession } from 'mongodb';
import { refundKey, type FinancialEvent, type RefundEvent } from '../events/financial-event';
import { eventKey, purchaseKey, type PurchaseEvent } from '../events/purchase-event';
import {
  PURCHASE_FINANCIAL_STATES, REFUND_CASES, REFUND_EFFECTS,
  type KafkaPosition, type PurchaseFinancialState, type RefundCase, type RefundEffect,
} from './refund-case';

export const INTEGRATION_RECORDS = 'purchase_integration_records';
export const PURCHASE_EFFECTS = 'confirmed_purchase_effects';

type Purchase = Omit<PurchaseEvent, 'eventId'>;

interface Receipt<Event extends FinancialEvent> {
  _id: string;
  canonical: string;
  event: Event;
  kafka: KafkaPosition;
}

export type IntegrationRecord = Receipt<PurchaseEvent>;

export interface PurchaseEffect {
  _id: string;
  canonical: string;
  purchase: Purchase;
  firstEventId: string;
  kafka: KafkaPosition;
}

export interface ConfirmedPurchaseTotals {
  amountMinor: string;
  confirmedPurchaseCount: string;
}

export interface NetRevenueTotals {
  grossAmountMinor: string;
  appliedRefundAmountMinor: string;
  appliedRefundCount: string;
  netAmountMinor: string;
  ledgerCoverage: 'local_ledger' | 'historical_purchase_gap';
  pendingRefundCount: string;
  coverageReviewRefundCount: string;
}

export class PurchaseLedgerConflict extends Error {
  override readonly name = 'PurchaseLedgerConflict';
}

const REFUND_RETRY_MS = 5000;
const REFUNDS_PER_PASS = 25;

export class PurchaseLedger {
  private readonly records;
  private readonly effects;
  private readonly refundCases;
  private readonly refundEffects;
  private readonly financialStates;

  constructor(private readonly mongo: MongoClient, database: string) {
    const db = mongo.db(database);
    this.records = db.collection<Receipt<FinancialEvent>>(INTEGRATION_RECORDS);
    this.effects = db.collection<PurchaseEffect>(PURCHASE_EFFECTS);
    this.refundCases = db.collection<RefundCase>(REFUND_CASES);
    this.refundEffects = db.collection<RefundEffect>(REFUND_EFFECTS);
    this.financialStates = db.collection<PurchaseFinancialState>(PURCHASE_FINANCIAL_STATES);
  }

  async initialize(): Promise<void> {
    await this.records.createIndex({
      'event.tenantId': 1, 'event.source': 1, 'event.payload.purchaseId': 1,
    });
    await this.effects.createIndex({
      'purchase.tenantId': 1, 'purchase.source': 1, 'purchase.payload.purchaseId': 1,
    });
    await this.refundCases.createIndex({ status: 1, nextAttemptAt: 1, _id: 1 });
    await this.refundCases.createIndex({ 'refund.tenantId': 1, 'refund.source': 1, status: 1 });
    await this.refundEffects.createIndex({ 'refund.tenantId': 1, 'refund.source': 1 });
  }

  async persist(event: FinancialEvent, kafka: KafkaPosition): Promise<void> {
    const _id = eventKey(event);
    const canonical = JSON.stringify(event);
    await this.transaction(async session => {
      const receipt = await this.records.findOne({ _id }, { session });
      if (receipt && receipt.canonical !== canonical) {
        throw new PurchaseLedgerConflict('Conflicting immutable event identity');
      }
      if (event.eventType === 'purchase.confirmed') {
        await this.persistPurchase(event, kafka, receipt !== null, session);
        return;
      }
      await this.persistRefund(event, kafka, session);
      if (!receipt) {
        await this.records.insertOne({ _id, canonical, event, kafka }, { session });
      }
    });
  }

  private async transaction(work: (session: ClientSession) => Promise<void>): Promise<void> {
    for (let attempt = 1; ; attempt++) {
      try {
        await this.mongo.withSession(session => session.withTransaction(() => work(session), {
          readConcern: { level: 'snapshot' },
          writeConcern: { w: 'majority', journal: true },
        }));
        return;
      } catch (error) {
        // A unique-key winner may arrive without a driver retry label.
        if (!(error instanceof MongoServerError && error.code === 11000) || attempt >= 3) throw error;
      }
    }
  }

  private purchaseReceipt(purchase: Purchase | RefundEffect['refund'], session: ClientSession) {
    return this.records.findOne({
      'event.tenantId': purchase.tenantId,
      'event.source': purchase.source,
      'event.payload.purchaseId': purchase.payload.purchaseId,
      'event.eventType': 'purchase.confirmed',
    }, { session, projection: { _id: 1 } });
  }

  private async persistPurchase(
    event: PurchaseEvent, kafka: KafkaPosition, hasReceipt: boolean, session: ClientSession,
  ): Promise<void> {
    const _id = purchaseKey(event);
    const { eventId, ...purchase } = event;
    const canonical = JSON.stringify(purchase);
    const effect = await this.effects.findOne({ _id }, { session });
    if (effect && effect.canonical !== canonical) {
      throw new PurchaseLedgerConflict('Conflicting immutable purchase identity');
    }
    if (!effect && (hasReceipt || await this.purchaseReceipt(purchase, session))) {
      throw new PurchaseLedgerConflict('Existing purchase receipt requires ledger coverage review');
    }
    if (!hasReceipt) {
      await this.records.insertOne({
        _id: eventKey(event), canonical: JSON.stringify(event), event, kafka,
      }, { session });
    }
    if (!effect) {
      await this.effects.insertOne({ _id, canonical, purchase, firstEventId: eventId, kafka }, { session });
    }
  }

  private async persistRefund(event: RefundEvent, kafka: KafkaPosition, session: ClientSession): Promise<void> {
    const _id = refundKey(event);
    const { eventId, ...refund } = event;
    const canonical = JSON.stringify(refund);
    const existing = await this.refundCases.findOne({ _id }, { session });
    if (existing) {
      if (existing.canonical !== canonical) {
        throw new PurchaseLedgerConflict('Conflicting immutable refund identity');
      }
      return;
    }
    const now = new Date();
    const refundCase: RefundCase = {
      _id, canonical, refund, firstEventId: eventId, kafka, status: 'pending', reason: 'awaiting_purchase',
      createdAt: now, updatedAt: now, nextAttemptAt: now,
    };
    await this.refundCases.insertOne(refundCase, { session });
    await this.resolveRefund(refundCase, now, session);
  }

  private async resolveRefund(refundCase: RefundCase, now: Date, session: ClientSession): Promise<void> {
    const { _id, canonical, refund, firstEventId, kafka } = refundCase;
    const purchaseId = purchaseKey(refund);
    const purchase = await this.effects.findOne({ _id: purchaseId }, { session });
    if (!purchase) {
      if (await this.purchaseReceipt(refund, session)) {
        await this.finishRefund(_id, 'coverage_review', 'historical_purchase_receipt', now, session);
      } else {
        await this.refundCases.updateOne({ _id, status: 'pending' }, {
          $set: { updatedAt: now, nextAttemptAt: new Date(now.getTime() + REFUND_RETRY_MS) },
        }, { session });
      }
      return;
    }

    const amount = refund.payload.amountMinor;
    const limitBeforeRefund = purchase.purchase.payload.amountMinor - amount;
    // Accepted purchase effects predate financial state. Initialize from an immutable
    // purchase effect within its first refund transaction.
    await this.financialStates.updateOne({ _id: purchaseId }, { $setOnInsert: { refundedMinor: 0 } }, {
      upsert: true, session,
    });
    const update = await this.financialStates.updateOne({
      _id: purchaseId, refundedMinor: { $lte: limitBeforeRefund },
    }, { $inc: { refundedMinor: amount } }, { session });
    if (update.matchedCount === 0) {
      const state = await this.financialStates.findOne({ _id: purchaseId }, { session });
      if (!state || !Number.isSafeInteger(state.refundedMinor) || state.refundedMinor <= limitBeforeRefund) {
        throw new Error('Purchase financial state did not establish a refund limit violation');
      }
      await this.finishRefund(_id, 'rejected', 'cumulative_refund_limit', now, session);
      return;
    }

    await this.refundEffects.insertOne({ _id, canonical, refund, firstEventId, kafka }, { session });
    await this.finishRefund(_id, 'applied', null, now, session);
  }

  private async finishRefund(
    _id: string, status: Exclude<RefundCase['status'], 'pending'>, reason: RefundCase['reason'],
    now: Date, session: ClientSession,
  ): Promise<void> {
    const update = await this.refundCases.updateOne({ _id, status: 'pending' }, {
      $set: { status, reason, updatedAt: now },
      $unset: { nextAttemptAt: '' },
    }, { session });
    if (update.matchedCount !== 1) throw new Error('Refund case is no longer pending');
  }

  async reconcileDue(shouldContinue: () => boolean): Promise<number> {
    const cutoff = new Date();
    const due = await this.refundCases.find({
      status: 'pending', nextAttemptAt: { $lte: cutoff },
    }, { sort: { nextAttemptAt: 1, _id: 1 }, limit: REFUNDS_PER_PASS }).toArray();
    let failures = 0;
    for (const candidate of due) {
      if (!shouldContinue()) break;
      try {
        await this.transaction(async session => {
          const current = await this.refundCases.findOne({
            _id: candidate._id, status: 'pending', nextAttemptAt: { $lte: cutoff },
          }, { session });
          if (current) await this.resolveRefund(current, new Date(), session);
        });
      } catch {
        failures += 1;
        // Back off a failed case without replacing a decision by another worker.
        await this.refundCases.updateOne({
          _id: candidate._id, status: 'pending', nextAttemptAt: candidate.nextAttemptAt,
        }, { $set: { nextAttemptAt: new Date(Date.now() + REFUND_RETRY_MS) } }, {
          writeConcern: { w: 'majority', journal: true },
        });
      }
    }
    return failures;
  }

  async confirmedTotal(
    { tenantId, source }: Pick<PurchaseEvent, 'tenantId' | 'source'>,
    session?: ClientSession,
  ): Promise<ConfirmedPurchaseTotals> {
    const effects = this.effects.find({ 'purchase.tenantId': tenantId, 'purchase.source': source }, {
      readConcern: { level: 'snapshot' },
      session,
      projection: { _id: 0, 'purchase.payload.amountMinor': 1 },
    });
    let total = 0n;
    let count = 0n;
    try {
      for await (const effect of effects) {
        total += BigInt(effect.purchase.payload.amountMinor);
        count += 1n;
      }
    } finally {
      await effects.close();
    }
    return { amountMinor: total.toString(), confirmedPurchaseCount: count.toString() };
  }

  async netRevenue(scope: Pick<PurchaseEvent, 'tenantId' | 'source'>): Promise<NetRevenueTotals> {
    const { tenantId, source } = scope;
    return this.mongo.withSession({ snapshot: true }, async session => {
      const { amountMinor } = await this.confirmedTotal(scope, session);
      const refundScope = { 'refund.tenantId': tenantId, 'refund.source': source };
      const refunds = this.refundEffects.find(refundScope, {
        session, projection: { _id: 0, 'refund.payload.amountMinor': 1 },
      });
      let applied = 0n;
      let appliedCount = 0n;
      try {
        for await (const effect of refunds) {
          applied += BigInt(effect.refund.payload.amountMinor);
          appliedCount += 1n;
        }
      } finally {
        await refunds.close();
      }
      const pending = await this.refundCases.countDocuments({ ...refundScope, status: 'pending' }, { session });
      const held = await this.refundCases.countDocuments({ ...refundScope, status: 'coverage_review' }, { session });
      const coverage = this.records.aggregate([
        { $match: { 'event.tenantId': tenantId, 'event.source': source, 'event.eventType': 'purchase.confirmed' } },
        { $lookup: {
          from: PURCHASE_EFFECTS,
          localField: 'event.payload.purchaseId',
          foreignField: 'purchase.payload.purchaseId',
          pipeline: [
            { $match: { 'purchase.tenantId': tenantId, 'purchase.source': source } },
            { $limit: 1 },
          ],
          as: 'purchaseEffect',
        } },
        { $match: { purchaseEffect: { $size: 0 } } },
        { $limit: 1 },
        { $project: { _id: 1 } },
      ], { session });
      try {
        const hasGap = held > 0 || await coverage.hasNext();
        return {
          grossAmountMinor: amountMinor,
          appliedRefundAmountMinor: applied.toString(),
          appliedRefundCount: appliedCount.toString(),
          netAmountMinor: (BigInt(amountMinor) - applied).toString(),
          ledgerCoverage: hasGap ? 'historical_purchase_gap' : 'local_ledger',
          pendingRefundCount: pending.toString(),
          coverageReviewRefundCount: held.toString(),
        };
      } finally {
        await coverage.close();
      }
    });
  }
}
