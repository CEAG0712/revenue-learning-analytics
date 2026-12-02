import {
  Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit, ServiceUnavailableException,
} from '@nestjs/common';
import { Kafka, KafkaJSNonRetriableError, Partitioners, type EachMessagePayload } from 'kafkajs';
import { MongoClient } from 'mongodb';
import type { AcademyScope } from '../auth/academy-credentials';
import { SETTINGS, type Settings } from '../config/settings';
import { parsePurchaseEvent, purchaseKey, type PurchaseEvent } from '../events/purchase-event';
import { PurchaseLedger, PurchaseLedgerConflict, type ConfirmedPurchaseTotals } from '../ledger/purchase-ledger';

// Existing T01 diagnostics still use this receipt representation.
export { INTEGRATION_RECORDS, type IntegrationRecord } from '../ledger/purchase-ledger';

@Injectable()
export class FinancialPipeline implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FinancialPipeline.name);
  private readonly kafka: Kafka;
  private readonly producer;
  private readonly consumer;
  private readonly mongo: MongoClient;
  private readonly ledger: PurchaseLedger;
  private assigned = false;
  private closing = false;

  constructor(@Inject(SETTINGS) private readonly settings: Settings) {
    this.kafka = new Kafka({
      clientId: settings.clientId,
      brokers: settings.brokers,
      connectionTimeout: 3000,
      requestTimeout: 5000,
      retry: { retries: 2 },
    });
    this.producer = this.kafka.producer({
      allowAutoTopicCreation: false,
      createPartitioner: Partitioners.DefaultPartitioner,
    });
    this.consumer = this.kafka.consumer({ groupId: settings.group, allowAutoTopicCreation: false });
    this.mongo = new MongoClient(settings.mongoUri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 5000,
      writeConcern: { w: 'majority', journal: true },
    });
    this.ledger = new PurchaseLedger(this.mongo, settings.database);
  }

  get ready(): boolean {
    return this.assigned && !this.closing;
  }

  async onModuleInit(): Promise<void> {
    this.consumer.on(this.consumer.events.GROUP_JOIN, ({ payload }) => {
      const partitions = payload.memberAssignment[this.settings.topic] ?? [];
      this.assigned = partitions.length > 0;
      this.logger.log({ action: 'group_join', group: this.settings.group, partitions });
    });
    for (const event of ['CRASH', 'STOP', 'DISCONNECT', 'REBALANCING'] as const) {
      this.consumer.on(this.consumer.events[event], () => { this.assigned = false; });
    }

    try {
      const hello = await this.mongo.db('admin').command({ hello: 1 });
      if (hello.setName !== 'rs0' || hello.isWritablePrimary !== true) {
        throw new Error('MongoDB rs0 writable primary is required');
      }
      await this.ledger.initialize();
      await this.producer.connect();
      await this.consumer.connect();
      await this.consumer.subscribe({ topic: this.settings.topic, fromBeginning: true });
      await this.consumer.run({ autoCommit: false, eachMessage: (record) => this.persistThenCommit(record) });
    } catch (error) {
      await this.onModuleDestroy();
      throw error;
    }
  }

  async publish(event: PurchaseEvent): Promise<void> {
    try {
      await this.producer.send({
        topic: this.settings.topic,
        acks: -1,
        timeout: 5000,
        messages: [{ key: purchaseKey(event), value: JSON.stringify(event) }],
      });
    } catch {
      this.logger.warn({ action: 'publication_unconfirmed', eventId: event.eventId });
      throw new ServiceUnavailableException('Broker publication could not be confirmed');
    }
  }

  confirmedPurchaseTotal(scope: AcademyScope): Promise<ConfirmedPurchaseTotals> {
    return this.ledger.confirmedTotal(scope);
  }

  private async persistThenCommit({ topic, partition, message }: EachMessagePayload): Promise<void> {
    const position = { topic, partition, offset: message.offset };
    try {
      let event: PurchaseEvent;
      try {
        event = parsePurchaseEvent(JSON.parse(message.value?.toString('utf8') ?? 'null'));
      } catch {
        throw new KafkaJSNonRetriableError('Invalid purchase record');
      }
      if (message.key?.toString('utf8') !== purchaseKey(event)) {
        throw new KafkaJSNonRetriableError('Incorrect purchase key');
      }

      try {
        await this.ledger.persist(event, position);
      } catch (error) {
        if (error instanceof PurchaseLedgerConflict) throw new KafkaJSNonRetriableError(error.message);
        throw error;
      }
      this.logger.log({ action: 'integration_record_durable', eventId: event.eventId, ...position });

      const nextOffset = (BigInt(message.offset) + 1n).toString();
      await this.consumer.commitOffsets([{ topic, partition, offset: nextOffset }]);
      this.logger.log({ action: 'processing_offset_committed', topic, partition, nextOffset });
    } catch (error) {
      this.logger.error({
        action: 'processing_position_failed',
        ...position,
        error: error instanceof Error ? error.name : 'UnknownError',
        reason: error instanceof KafkaJSNonRetriableError ? error.message : undefined,
        code: typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined,
      });
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.closing) return;
    this.closing = true;
    try {
      await this.consumer.disconnect();
    } finally {
      const results = await Promise.allSettled([this.producer.disconnect(), this.mongo.close()]);
      for (const result of results) {
        if (result.status === 'rejected') this.logger.warn('A pipeline connection failed to close');
      }
    }
  }
}
