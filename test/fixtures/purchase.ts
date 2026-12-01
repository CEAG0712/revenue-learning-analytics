export const purchase = {
  eventId: 'evt_001',
  eventType: 'purchase.confirmed',
  schemaVersion: 1,
  source: 'payments',
  tenantId: 'academy_001',
  occurredAt: '2026-12-01T15:00:00Z',
  payload: {
    purchaseId: 'purchase_001',
    campaignId: 'campaign_A',
    amountMinor: 10000,
    currency: 'USD',
  },
} as const;
