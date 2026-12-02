import type { RefundEvent } from '../events/financial-event';

export const REFUND_CASES = 'refund_cases';
export const REFUND_EFFECTS = 'confirmed_refund_effects';
export const PURCHASE_FINANCIAL_STATES = 'purchase_financial_states';

export type KafkaPosition = { topic: string; partition: number; offset: string };
type Refund = Omit<RefundEvent, 'eventId'>;

export interface RefundEffect {
  _id: string;
  canonical: string;
  refund: Refund;
  firstEventId: string;
  kafka: KafkaPosition;
}

export interface RefundCase extends RefundEffect {
  status: 'pending' | 'applied' | 'rejected' | 'coverage_review';
  reason: 'awaiting_purchase' | 'cumulative_refund_limit' | 'historical_purchase_receipt' | null;
  createdAt: Date;
  updatedAt: Date;
  nextAttemptAt?: Date;
}

export interface PurchaseFinancialState {
  _id: string;
  refundedMinor: number;
}
