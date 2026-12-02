import { Controller, ForbiddenException, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ReportingGuard, type ReportingRequest } from '../auth/reporting.guard';
import { FinancialPipeline } from '../messaging/financial-pipeline';

@Controller('v1/reports')
export class PurchaseReportController {
  constructor(private readonly pipeline: FinancialPipeline) {}

  @Get('confirmed-purchase-revenue')
  @UseGuards(ReportingGuard)
  async confirmedPurchaseRevenue(
    @Req() request: ReportingRequest,
    @Query('tenantId') assertedTenant: unknown,
    @Query('source') assertedSource: unknown,
  ) {
    const { tenantId, source } = request.reportingScope;
    if ((assertedTenant !== undefined && assertedTenant !== tenantId) ||
        (assertedSource !== undefined && assertedSource !== source)) {
      throw new ForbiddenException('Reporting scope mismatch');
    }
    const { amountMinor, confirmedPurchaseCount } = await this.pipeline.confirmedPurchaseTotal(request.reportingScope);
    return { metric: 'confirmed_purchase_revenue', tenantId, source, currency: 'USD', amountMinor, confirmedPurchaseCount };
  }
}
