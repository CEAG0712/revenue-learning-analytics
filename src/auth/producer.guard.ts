import { createHash, timingSafeEqual } from 'node:crypto';
import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { SETTINGS, type Settings } from '../config/settings';

export interface ProducerPrincipal {
  tenantId: string;
  source: 'payments';
}

export interface ProducerRequest {
  headers: { authorization?: string };
  producer: ProducerPrincipal;
}

function digest(token: string): Buffer {
  return createHash('sha256').update(token).digest();
}

@Injectable()
export class ProducerGuard implements CanActivate {
  private readonly tokenA: Buffer;
  private readonly tokenB: Buffer;

  constructor(@Inject(SETTINGS) settings: Settings) {
    this.tokenA = digest(settings.tokenA);
    this.tokenB = digest(settings.tokenB);
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<ProducerRequest>();
    const header = request.headers.authorization;
    const token = typeof header === 'string' && /^Bearer [A-Za-z0-9_-]{32,128}$/i.test(header)
      ? header.slice(7)
      : '';
    const supplied = digest(token);
    const matchesA = timingSafeEqual(supplied, this.tokenA);
    const matchesB = timingSafeEqual(supplied, this.tokenB);
    if (!matchesA && !matchesB) throw new UnauthorizedException('Valid producer credential required');

    request.producer = {
      tenantId: matchesA ? 'academy_001' : 'academy_002',
      source: 'payments',
    };
    return true;
  }
}
