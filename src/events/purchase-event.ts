import 'reflect-metadata';
import { plainToInstance, Type } from 'class-transformer';
import {
  Equals, IsDefined, IsInt, IsISO8601, IsObject, IsString, Matches, Max, Min,
  ValidateNested, validateSync,
} from 'class-validator';

const identifier = /^[A-Za-z0-9_-]{1,64}$/;
const campaignIdentifier = /^[A-Za-z0-9_-]{1,32}$/;

class PurchasePayload {
  @IsString()
  @Matches(identifier)
  purchaseId!: string;

  @IsString()
  @Matches(campaignIdentifier)
  campaignId!: string;

  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  amountMinor!: number;

  @Equals('USD')
  currency!: 'USD';
}

export class PurchaseEvent {
  @IsString()
  @Matches(identifier)
  eventId!: string;

  @Equals('purchase.confirmed')
  eventType!: 'purchase.confirmed';

  @Equals(1)
  schemaVersion!: 1;

  @Equals('payments')
  source!: 'payments';

  @IsString()
  @Matches(identifier)
  tenantId!: string;

  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/)
  occurredAt!: string;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => PurchasePayload)
  payload!: PurchasePayload;
}

export function parsePurchaseEvent(input: unknown): PurchaseEvent {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Expected an event object');
  }
  const event = plainToInstance(PurchaseEvent, input);
  if (validateSync(event, { whitelist: true, forbidNonWhitelisted: true }).length ||
      !Number.isFinite(Date.parse(event.occurredAt))) {
    throw new Error('Invalid purchase event');
  }

  return {
    eventId: event.eventId,
    eventType: event.eventType,
    schemaVersion: event.schemaVersion,
    source: event.source,
    tenantId: event.tenantId,
    occurredAt: new Date(event.occurredAt).toISOString(),
    payload: {
      purchaseId: event.payload.purchaseId,
      campaignId: event.payload.campaignId,
      amountMinor: event.payload.amountMinor,
      currency: event.payload.currency,
    },
  };
}

export function purchaseKey(event: PurchaseEvent): string {
  return JSON.stringify([event.tenantId, event.source, event.payload.purchaseId]);
}

export function eventKey(event: PurchaseEvent): string {
  return JSON.stringify([event.tenantId, event.source, event.eventId]);
}
