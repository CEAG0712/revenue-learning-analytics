import { plainToInstance, Type } from 'class-transformer';
import {
  Equals, IsDefined, IsInt, IsObject, IsString, Matches, Max, Min, ValidateNested, validateSync,
} from 'class-validator';
import { EventEnvelope, identifier } from './event-envelope';
import { parsePurchaseEvent, type PurchaseEvent } from './purchase-event';

class RefundPayload {
  @IsString()
  @Matches(identifier)
  refundId!: string;

  @IsString()
  @Matches(identifier)
  purchaseId!: string;

  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  amountMinor!: number;

  @Equals('USD')
  currency!: 'USD';
}

export class RefundEvent extends EventEnvelope {
  @Equals('refund.confirmed')
  eventType!: 'refund.confirmed';

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => RefundPayload)
  payload!: RefundPayload;
}

export type FinancialEvent = PurchaseEvent | RefundEvent;

const refundEventFields = ['eventId', 'eventType', 'schemaVersion', 'source', 'tenantId', 'occurredAt', 'payload'];
const refundPayloadFields = ['refundId', 'purchaseId', 'amountMinor', 'currency'];

function hasExactFields(input: unknown, fields: string[]): boolean {
  return input !== null && typeof input === 'object' && !Array.isArray(input) &&
    Object.keys(input).length === fields.length && fields.every(field => Object.hasOwn(input, field));
}

export function parseFinancialEvent(input: unknown): FinancialEvent {
  if (!input || typeof input !== 'object' || !('eventType' in input) || input.eventType !== 'refund.confirmed') {
    return parsePurchaseEvent(input);
  }
  if (!hasExactFields(input, refundEventFields) ||
      !('payload' in input) || !hasExactFields(input.payload, refundPayloadFields)) {
    throw new Error('Invalid refund event');
  }
  const event = plainToInstance(RefundEvent, input);
  if (validateSync(event, { whitelist: true, forbidNonWhitelisted: true }).length ||
      !Number.isFinite(Date.parse(event.occurredAt))) {
    throw new Error('Invalid refund event');
  }
  return {
    eventId: event.eventId,
    eventType: event.eventType,
    schemaVersion: event.schemaVersion,
    source: event.source,
    tenantId: event.tenantId,
    occurredAt: new Date(event.occurredAt).toISOString(),
    payload: {
      refundId: event.payload.refundId,
      purchaseId: event.payload.purchaseId,
      amountMinor: event.payload.amountMinor,
      currency: event.payload.currency,
    },
  };
}

export function refundKey(event: RefundEvent): string {
  return JSON.stringify([event.tenantId, event.source, event.payload.refundId]);
}
