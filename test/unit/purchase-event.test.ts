import { eventKey, parsePurchaseEvent, purchaseKey } from '../../src/events/purchase-event';
import { purchase } from '../fixtures/purchase';

test('normalizes the purchase and binds event and partition keys to the tenant and source', () => {
  const event = parsePurchaseEvent(purchase);
  expect(event.occurredAt).toBe('2026-12-01T15:00:00.000Z');
  expect(eventKey(event)).toBe('["academy_001","payments","evt_001"]');
  expect(purchaseKey(event)).toBe('["academy_001","payments","purchase_001"]');
  expect(parsePurchaseEvent({ ...purchase, occurredAt: '2026-12-01T10:00:00-05:00' })).toEqual(event);
});

test.each([0, 1.5, '10000', 2 ** 53])('rejects an invalid minor-unit amount %p', (amountMinor) => {
  expect(() => parsePurchaseEvent({ ...purchase, payload: { ...purchase.payload, amountMinor } })).toThrow();
});

test.each([
  { ...purchase, schemaVersion: '1' },
  { ...purchase, privileged: true },
  { ...purchase, occurredAt: '2026-02-30T15:00:00Z' },
  { ...purchase, occurredAt: '2026-12-01T15:00:00' },
  { ...purchase, payload: { ...purchase.payload, currency: 'EUR' } },
  { ...purchase, payload: { ...purchase.payload, internal: true } },
  { ...purchase, payload: [] },
])('rejects an invalid envelope or payload %#', (event) => {
  expect(() => parsePurchaseEvent(event)).toThrow();
});

test.each([1, 32, 33, 64])('preserves a %i-character version 1 campaign identifier', (length) => {
  const campaignId = 'aB_9-'.repeat(13).slice(0, length);
  const event = parsePurchaseEvent({ ...purchase, payload: { ...purchase.payload, campaignId } });
  expect(event.payload.campaignId).toBe(campaignId);
});

test.each(['', 'A'.repeat(65), 'A B', 'A\n'])(
  'rejects an invalid version 1 campaign identifier %p',
  (campaignId) => {
    const input = { ...purchase, payload: { ...purchase.payload, campaignId } };
    expect(() => parsePurchaseEvent(input)).toThrow('Invalid purchase event');
  },
);


test.each([64, 65])(
  'preserves the purchase identifier rule at length %i',
  (length) => {
    const input = {
      ...purchase,
      payload: {
        ...purchase.payload,
        purchaseId: 'A'.repeat(length),
      },
    };

    if (length === 64) {
      expect(parsePurchaseEvent(input).payload.purchaseId)
        .toBe(input.payload.purchaseId);
    } else {
      expect(() => parsePurchaseEvent(input)).toThrow();
    }
  },
);

test.each(['eventId', 'tenantId'] as const)(
  'preserves the 64-character limit for %s',
  (field) => {
    const valid = {
      ...purchase,
      [field]: 'A'.repeat(64),
    };

    const invalid = {
      ...purchase,
      [field]: 'A'.repeat(65),
    };

    expect(parsePurchaseEvent(valid)[field]).toBe(valid[field]);
    expect(() => parsePurchaseEvent(invalid)).toThrow();
  },
);
