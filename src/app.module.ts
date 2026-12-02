import { Module } from '@nestjs/common';
import { ConfigModule, registerAs } from '@nestjs/config';
import { ProducerGuard } from './auth/producer.guard';
import { ReportingGuard } from './auth/reporting.guard';
import { loadSettings, SETTINGS } from './config/settings';
import { EventsController } from './events/events.controller';
import { FinancialPipeline } from './messaging/financial-pipeline';
import { PurchaseReportController } from './reporting/purchase-report.controller';

export const p2Config = registerAs('p2', () => loadSettings(process.env));

@Module({
  imports: [ConfigModule.forRoot({ ignoreEnvFile: true, load: [p2Config] })],
  controllers: [EventsController, PurchaseReportController],
  providers: [
    { provide: SETTINGS, useExisting: p2Config.KEY },
    ProducerGuard,
    ReportingGuard,
    FinancialPipeline,
  ],
})
export class AppModule {}
