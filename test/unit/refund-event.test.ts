import { parseFinancialEvent, refundKey } from '../../src/events/financial-event';
import { eventKey, purchaseKey } from '../../src/events/purchase-event';
import { purchase } from '../fixtures/purchase';
import { refund } from '../fixtures/refund';

test('refund v1 canonicalizes timestamps and scopes the three identities', () => {
  const event = parseFinancialEvent({ ...refund, occurredAt: '2026-12-01T11:00:00-05:00' });
  expect(event).toEqual({ ...refund, occurredAt: '2026-12-01T16:00:00.000Z' });
  expect(eventKey(event)).toBe('["academy_001","payments","evt_refund"]');
  expect(purchaseKey(event)).toBe(purchaseKey(parseFinancialEvent(purchase)));
  if (event.eventType !== 'refund.confirmed') throw new Error('Expected refund');
  expect(refundKey(event)).toBe('["academy_001","payments","refund_001"]');
});

test.each([
  { ...refund, schemaVersion: 2 },
  { ...refund, occurredAt: '2026-12-01T16:00:00' },
  { ...refund, source: 'other' },
  { ...refund, traceId: 'unapproved' },
  { ...refund, payload: { ...refund.payload, campaignId: 'campaign_A' } },
  { ...refund, payload: { ...refund.payload, constructor: 'unapproved' } },
  { ...refund, payload: [refund.payload] },
  { ...refund, payload: { ...refund.payload, refundId: 'a'.repeat(65) } },
  { ...refund, payload: { ...refund.payload, purchaseId: '' } },
  { ...refund, payload: { ...refund.payload, amountMinor: '3000' } },
  { ...refund, payload: { ...refund.payload, amountMinor: 0 } },
  { ...refund, payload: { ...refund.payload, amountMinor: 3.5 } },
  { ...refund, payload: { ...refund.payload, amountMinor: Number.MAX_SAFE_INTEGER + 1 } },
  { ...refund, payload: { ...refund.payload, currency: undefined } },
  { ...refund, payload: { ...refund.payload, currency: 'EUR' } },
])('refund v1 rejects %j', input => {
  expect(() => parseFinancialEvent(input)).toThrow('Invalid refund event');
});
