import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Kafka, Partitioners } from 'kafkajs';
import { MongoClient } from 'mongodb';
import request from 'supertest';
import { AppModule, p2Config } from '../../src/app.module';
import { eventKey, purchaseKey } from '../../src/events/purchase-event';
import { INTEGRATION_RECORDS, type IntegrationRecord } from '../../src/messaging/financial-pipeline';
import { isolatedSettings } from '../fixtures/isolated-settings';
import { purchase } from '../fixtures/purchase';

async function until<T>(description: string, read: () => Promise<T | undefined>): Promise<T> {
  const deadline = Date.now() + 10_000;
  do {
    const result = await read();
    if (result !== undefined) return result;
    await delay(100);
  } while (Date.now() < deadline);
  throw new Error('Timed out waiting for ' + description);
}

for (const length of [32, 33, 64, 65]) {
  test('campaign length ' + length + ' through admission and broker consumption',
    { timeout: 40_000 }, async () => {
      const settings = isolatedSettings();
      const kafka = new Kafka({ brokers: settings.brokers, requestTimeout: 4000, retry: { retries: 1 } });
      const admin = kafka.admin();
      const producer = kafka.producer({
        allowAutoTopicCreation: false,
        createPartitioner: Partitioners.DefaultPartitioner,
      });
      const mongo = new MongoClient(settings.mongoUri, { serverSelectionTimeoutMS: 5000, socketTimeoutMS: 5000 });
      const records = mongo.db(settings.database).collection<IntegrationRecord>(INTEGRATION_RECORDS);
      const event = {
        ...purchase,
        eventId: 'evt_campaign_' + length,
        occurredAt: '2026-12-01T15:00:00.000Z',
        payload: { ...purchase.payload, campaignId: 'A'.repeat(length) },
      };
      let app: INestApplication | undefined;

      try {
        await admin.connect();
        assert.equal(await admin.createTopics({
          topics: [{ topic: settings.topic, numPartitions: 3, replicationFactor: 1 }],
        }), true);
        const module = await Test.createTestingModule({ imports: [AppModule] })
          .overrideProvider(p2Config.KEY).useValue(settings).compile();
        app = module.createNestApplication({ logger: ['error', 'warn', 'log'] });
        await app.listen(0, settings.host);
        const api = request(await app.getUrl());
        const readiness = async () => (await api.get('/health/ready')).status;
        const readPositions = async () =>
          (await admin.fetchTopicOffsets(settings.topic)).sort((a, b) => a.partition - b.partition);
        const readCommits = async () =>
          (await admin.fetchOffsets({ groupId: settings.group, topics: [settings.topic] }))[0]
            ?.partitions.sort((a, b) => a.partition - b.partition);

        const readyBefore = await until('initial readiness', async () => {
          const status = await readiness();
          return status === 200 ? status : undefined;
        });
        const positionsBefore = await readPositions();
        const commitsBefore = await readCommits();
        assert.ok(commitsBefore?.length === 3 && commitsBefore.every(({ offset }) => offset === '-1'));

        const accepted = length === 32;
        const response = await api.post('/v1/events').auth(settings.tokenA, { type: 'bearer' })
          .send(event).expect(accepted ? 202 : 400);
        const positionsAfterAdmission = await readPositions();
        let brokerAck;
        let readyAfter: number;

        if (accepted) {
          assert.deepEqual(response.body, { status: 'admitted', eventId: event.eventId });
          await until('commit for the admitted record', async () => {
            const commits = await readCommits();
            return commits?.find(({ offset }) => offset === '1');
          });
          readyAfter = await readiness();
          assert.equal(readyAfter, 200);
        } else {
          assert.deepEqual(positionsAfterAdmission, positionsBefore);
          assert.equal(await records.countDocuments(), 0);
          assert.equal(await readiness(), 200);

          // Simulate a retained record under the old wire format on a fresh topic.
          // The 65-character probe is an invalid negative control for both rules.
          const following = {
            ...event,
            eventId: 'evt_following_' + length,
            payload: { ...event.payload, campaignId: 'A'.repeat(32) },
          };
          await producer.connect();
          brokerAck = await producer.send({
            topic: settings.topic,
            acks: -1,
            messages: [event, following].map(value => ({
              key: purchaseKey(value),
              value: JSON.stringify(value),
              partition: 0,
            })),
          });
          assert.equal(brokerAck[0]?.partition, 0);
          assert.equal(brokerAck[0]?.baseOffset, '0');
          readyAfter = await until('readiness after the unfinished record', async () => {
            const status = await readiness();
            return status === 503 ? status : undefined;
          });
        }

        const positionsAfter = await readPositions();
        const commitsAfter = await readCommits();
        const stored = await records.find().toArray();
        if (accepted) {
          assert.equal(stored.length, 1);
          const record = stored[0];
          assert.deepEqual(record, {
            _id: eventKey(event),
            event,
            canonical: JSON.stringify(event),
            kafka: { topic: settings.topic, partition: 0, offset: '0' },
          });
        } else {
          assert.deepEqual(stored, []);
        }
        assert.deepEqual(positionsAfter.map(({ low, high }) => [low, high]),
          [['0', accepted ? '1' : '2'], ['0', '0'], ['0', '0']]);
        assert.deepEqual(commitsAfter?.map(({ offset }) => offset), [accepted ? '1' : '-1', '-1', '-1']);

        console.info('P2 campaign compatibility evidence', JSON.stringify({
          length, event, topic: settings.topic, group: settings.group, database: settings.database,
          admission: response.status, readyBefore, readyAfter, positionsBefore, commitsBefore,
          positionsAfterAdmission, brokerAck, positionsAfter, commitsAfter, stored,
        }));
      } finally {
        try {
          await app?.close();
        } finally {
          await Promise.all([mongo.close(), admin.disconnect(), producer.disconnect()]);
        }
      }
    });
}
