import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { SETTINGS, type Settings } from '../config/settings';
import { AcademyCredentials, type AcademyScope } from './academy-credentials';

export interface ProducerRequest {
  headers: { authorization?: string };
  producer: AcademyScope;
}

@Injectable()
export class ProducerGuard implements CanActivate {
  private readonly credentials: AcademyCredentials;

  constructor(@Inject(SETTINGS) settings: Settings) {
    this.credentials = new AcademyCredentials(settings.tokenA, settings.tokenB);
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<ProducerRequest>();
    const scope = this.credentials.scope(request.headers.authorization);
    if (!scope) throw new UnauthorizedException('Valid producer credential required');
    request.producer = scope;
    return true;
  }
}
