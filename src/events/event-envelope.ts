import { Equals, IsISO8601, IsString, Matches } from 'class-validator';

export const identifier = /^[A-Za-z0-9_-]{1,64}$/;

export class EventEnvelope {
  @IsString()
  @Matches(identifier)
  eventId!: string;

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
}
