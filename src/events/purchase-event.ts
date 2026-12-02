import 'reflect-metadata';
import { plainToInstance, Type } from 'class-transformer';
import {
  Equals, IsDefined, IsInt, IsObject, IsString, Matches, Max, Min,
  ValidateNested, validateSync,
} from 'class-validator';

import { EventEnvelope, identifier } from './event-envelope';

class PurchasePayload {
  @IsString()
  @Matches(identifier)
  purchaseId!: string;

  @IsString()
  @Matches(identifier)
  campaignId!: string;

  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  amountMinor!: number;

  @Equals('USD')
  currency!: 'USD';
}

export class PurchaseEvent extends EventEnvelope {
  @Equals('purchase.confirmed')
  eventType!: 'purchase.confirmed';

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

export function purchaseKey(event: Pick<EventEnvelope, 'tenantId' | 'source'> & { payload: { purchaseId: string } }): string {
  return JSON.stringify([event.tenantId, event.source, event.payload.purchaseId]);
}

export function eventKey(event: Pick<EventEnvelope, 'tenantId' | 'source' | 'eventId'>): string {
  return JSON.stringify([event.tenantId, event.source, event.eventId]);
}
