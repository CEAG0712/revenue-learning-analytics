import { Module } from '@nestjs/common';
import { ConfigModule, registerAs } from '@nestjs/config';
import { ProducerGuard } from './auth/producer.guard';
import { loadSettings, SETTINGS } from './config/settings';
import { EventsController } from './events/events.controller';
import { FinancialPipeline } from './messaging/financial-pipeline';

export const p2Config = registerAs('p2', () => loadSettings(process.env));

@Module({
  imports: [ConfigModule.forRoot({ ignoreEnvFile: true, load: [p2Config] })],
  controllers: [EventsController],
  providers: [
    { provide: SETTINGS, useExisting: p2Config.KEY },
    ProducerGuard,
    FinancialPipeline,
  ],
})
export class AppModule {}
