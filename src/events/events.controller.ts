import {
  BadRequestException, Body, Controller, ForbiddenException, Get, HttpCode, Post, Req,
  ServiceUnavailableException, UseGuards,
} from '@nestjs/common';
import { ProducerGuard, type ProducerRequest } from '../auth/producer.guard';
import { FinancialPipeline } from '../messaging/financial-pipeline';
import { parsePurchaseEvent, type PurchaseEvent } from './purchase-event';

@Controller()
export class EventsController {
  constructor(private readonly pipeline: FinancialPipeline) {}

  @Get('health/ready')
  readiness() {
    if (!this.pipeline.ready) throw new ServiceUnavailableException('Consumer assignment unavailable');
    return { status: 'ready' };
  }

  @Post('v1/events')
  @UseGuards(ProducerGuard)
  @HttpCode(202)
  async admit(@Body() body: unknown, @Req() request: ProducerRequest) {
    let event: PurchaseEvent;
    try {
      event = parsePurchaseEvent(body);
    } catch {
      throw new BadRequestException('Invalid purchase event');
    }
    if (event.payload.campaignId.length > 32) {
      throw new BadRequestException('Invalid purchase event');
    }
    const { tenantId, source } = request.producer;
    if (event.tenantId !== tenantId || event.source !== source) {
      throw new ForbiddenException('Producer scope mismatch');
    }
    await this.pipeline.publish({ ...event, tenantId, source });
    return { status: 'admitted', eventId: event.eventId };
  }
}
