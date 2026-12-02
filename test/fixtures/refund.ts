import { purchase } from './purchase';

export const refund = {
  eventId: 'evt_refund',
  eventType: 'refund.confirmed',
  schemaVersion: 1,
  source: 'payments',
  tenantId: purchase.tenantId,
  occurredAt: '2026-12-01T16:00:00Z',
  payload: {
    refundId: 'refund_001',
    purchaseId: purchase.payload.purchaseId,
    amountMinor: 3000,
    currency: 'USD',
  },
} as const;
