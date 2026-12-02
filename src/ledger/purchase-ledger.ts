import { MongoClient, MongoServerError } from 'mongodb';
import { eventKey, purchaseKey, type PurchaseEvent } from '../events/purchase-event';

export const INTEGRATION_RECORDS = 'purchase_integration_records';
export const PURCHASE_EFFECTS = 'confirmed_purchase_effects';

type KafkaPosition = { topic: string; partition: number; offset: string };
type Purchase = Omit<PurchaseEvent, 'eventId'>;

export interface IntegrationRecord {
  _id: string;
  canonical: string;
  event: PurchaseEvent;
  kafka: KafkaPosition;
}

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

export class PurchaseLedgerConflict extends Error {
  override readonly name = 'PurchaseLedgerConflict';
}

export class PurchaseLedger {
  private readonly records;
  private readonly effects;

  constructor(private readonly mongo: MongoClient, database: string) {
    const db = mongo.db(database);
    this.records = db.collection<IntegrationRecord>(INTEGRATION_RECORDS);
    this.effects = db.collection<PurchaseEffect>(PURCHASE_EFFECTS);
  }

  async initialize(): Promise<void> {
    await this.records.createIndex({
      'event.tenantId': 1, 'event.source': 1, 'event.payload.purchaseId': 1,
    });
    await this.effects.createIndex({ 'purchase.tenantId': 1, 'purchase.source': 1 });
  }

  async persist(event: PurchaseEvent, kafka: KafkaPosition): Promise<void> {
    const receiptId = eventKey(event);
    const purchaseId = purchaseKey(event);
    const eventCanonical = JSON.stringify(event);
    const { eventId, ...purchase } = event;
    const purchaseCanonical = JSON.stringify(purchase);

    for (let attempt = 1; ; attempt++) {
      try {
        await this.mongo.withSession(session => session.withTransaction(async () => {
          const receipt = await this.records.findOne({ _id: receiptId }, { session });
          if (receipt && receipt.canonical !== eventCanonical) {
            throw new PurchaseLedgerConflict('Conflicting immutable event identity');
          }

          const effect = await this.effects.findOne({ _id: purchaseId }, { session });
          if (effect && effect.canonical !== purchaseCanonical) {
            throw new PurchaseLedgerConflict('Conflicting immutable purchase identity');
          }
          if (!effect) {
            const historical = receipt ?? await this.records.findOne({
              'event.tenantId': event.tenantId,
              'event.source': event.source,
              'event.payload.purchaseId': event.payload.purchaseId,
            }, { session, projection: { _id: 1 } });
            if (historical) {
              throw new PurchaseLedgerConflict('Existing purchase receipt requires ledger coverage review');
            }
          }

          if (!receipt) {
            await this.records.insertOne({ _id: receiptId, canonical: eventCanonical, event, kafka }, { session });
          }
          if (!effect) {
            await this.effects.insertOne({
              _id: purchaseId, canonical: purchaseCanonical, purchase, firstEventId: eventId, kafka,
            }, { session });
          }
        }, {
          readConcern: { level: 'snapshot' },
          writeConcern: { w: 'majority', journal: true },
        }));
        return;
      } catch (error) {
        // A competing insert can win a unique key without a driver retry label.
        // Read the winner and compare its immutable fields in a fresh transaction.
        if (!(error instanceof MongoServerError && error.code === 11000) || attempt >= 3) throw error;
      }
    }
  }

  async confirmedTotal(
    { tenantId, source }: Pick<PurchaseEvent, 'tenantId' | 'source'>,
  ): Promise<ConfirmedPurchaseTotals> {
    const effects = this.effects.find({ 'purchase.tenantId': tenantId, 'purchase.source': source }, {
      readConcern: { level: 'snapshot' },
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
}
