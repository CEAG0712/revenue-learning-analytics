import { createHash, timingSafeEqual } from 'node:crypto';

export interface AcademyScope {
  tenantId: 'academy_001' | 'academy_002';
  source: 'payments';
}

function digest(token: string): Buffer {
  return createHash('sha256').update(token).digest();
}

export class AcademyCredentials {
  private readonly tokenA?: Buffer;
  private readonly tokenB?: Buffer;

  constructor(tokenA?: string, tokenB?: string) {
    this.tokenA = tokenA ? digest(tokenA) : undefined;
    this.tokenB = tokenB ? digest(tokenB) : undefined;
  }

  scope(header: unknown): AcademyScope | undefined {
    const token = typeof header === 'string' && /^Bearer [A-Za-z0-9_-]{32,128}$/i.test(header)
      ? header.slice(7)
      : '';
    const supplied = digest(token);
    const matchesA = this.tokenA && timingSafeEqual(supplied, this.tokenA);
    const matchesB = this.tokenB && timingSafeEqual(supplied, this.tokenB);
    if (matchesA || matchesB) {
      return { tenantId: matchesA ? 'academy_001' : 'academy_002', source: 'payments' };
    }
  }
}
