import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { SETTINGS, type Settings } from '../config/settings';
import { AcademyCredentials, type AcademyScope } from './academy-credentials';

export interface ReportingRequest {
  headers: { authorization?: string };
  reportingScope: AcademyScope;
}

@Injectable()
export class ReportingGuard implements CanActivate {
  private readonly credentials: AcademyCredentials;

  constructor(@Inject(SETTINGS) settings: Settings) {
    this.credentials = new AcademyCredentials(settings.reportTokenA, settings.reportTokenB);
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<ReportingRequest>();
    const scope = this.credentials.scope(request.headers.authorization);
    if (!scope) throw new UnauthorizedException('Valid reporting credential required');
    request.reportingScope = scope;
    return true;
  }
}
