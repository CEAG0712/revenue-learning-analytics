import { Controller, ForbiddenException, Get, Query, Req, UseGuards } from '@nestjs/common';
import type { AcademyScope } from '../auth/academy-credentials';
import { ReportingGuard, type ReportingRequest } from '../auth/reporting.guard';
import { FinancialPipeline } from '../messaging/financial-pipeline';

@Controller('v1/reports')
@UseGuards(ReportingGuard)
export class PurchaseReportController {
  constructor(private readonly pipeline: FinancialPipeline) {}

  @Get('confirmed-purchase-revenue')
  async confirmedPurchaseRevenue(
    @Req() request: ReportingRequest,
    @Query('tenantId') assertedTenant: unknown,
    @Query('source') assertedSource: unknown,
  ) {
    const { tenantId, source } = request.reportingScope;
    this.assertScope(request.reportingScope, assertedTenant, assertedSource);
    const { amountMinor, confirmedPurchaseCount } = await this.pipeline.confirmedPurchaseTotal(request.reportingScope);
    return { metric: 'confirmed_purchase_revenue', tenantId, source, currency: 'USD', amountMinor, confirmedPurchaseCount };
  }

  @Get('net-revenue')
  async netRevenue(
    @Req() request: ReportingRequest,
    @Query('tenantId') assertedTenant: unknown,
    @Query('source') assertedSource: unknown,
  ) {
    const { tenantId, source } = request.reportingScope;
    this.assertScope(request.reportingScope, assertedTenant, assertedSource);
    const totals = await this.pipeline.netRevenue(request.reportingScope);
    return { metric: 'net_revenue', tenantId, source, currency: 'USD', ...totals };
  }

  private assertScope({ tenantId, source }: AcademyScope, assertedTenant: unknown, assertedSource: unknown) {
    if ((assertedTenant !== undefined && assertedTenant !== tenantId) ||
        (assertedSource !== undefined && assertedSource !== source)) {
      throw new ForbiddenException('Reporting scope mismatch');
    }
  }
}
