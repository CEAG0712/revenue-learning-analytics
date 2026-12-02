import { randomBytes } from 'node:crypto';
import { loadSettings } from '../../src/config/settings';

export function isolatedSettings() {
  const run = randomBytes(6).toString('hex');
  return loadSettings({
    MONGODB_DATABASE: 'p2_analytics_' + run,
    KAFKA_FINANCIAL_TOPIC: 'financial.events.v1.' + run,
    KAFKA_GROUP_ID: 'p2-financial-consumer-' + run,
    P2_ACADEMY_001_TOKEN: randomBytes(32).toString('hex'),
    P2_ACADEMY_002_TOKEN: randomBytes(32).toString('hex'),
    P2_ACADEMY_001_REPORT_TOKEN: randomBytes(32).toString('hex'),
    P2_ACADEMY_002_REPORT_TOKEN: randomBytes(32).toString('hex'),
  });
}
