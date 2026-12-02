export const SETTINGS = Symbol('settings');

export function loadSettings(env: NodeJS.ProcessEnv) {
  const host = env.HOST ?? '127.0.0.1';
  const port = Number(env.PORT ?? '3000');
  if (host !== '127.0.0.1' || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Expected loopback HOST and a valid PORT');
  }

  const brokers = (env.KAFKA_BROKERS ?? '127.0.0.1:19092').split(',');
  if (brokers.length !== 1 || brokers[0] !== '127.0.0.1:19092') {
    throw new Error('Expected the local P2 Kafka listener');
  }
  const mongoUri = env.MONGODB_URI ?? 'mongodb://127.0.0.1:27018/?replicaSet=rs0&directConnection=true';
  const mongo = URL.parse(mongoUri);
  if (!mongo || mongo.protocol !== 'mongodb:' || mongo.host !== '127.0.0.1:27018' ||
      mongo.searchParams.get('replicaSet') !== 'rs0' ||
      mongo.searchParams.get('directConnection') !== 'true') {
    throw new Error('Expected the local P2 MongoDB replica-set endpoint');
  }

  const tokenA = env.P2_ACADEMY_001_TOKEN;
  const tokenB = env.P2_ACADEMY_002_TOKEN;
  const tokenPattern = /^[A-Za-z0-9_-]{32,128}$/;
  if (!tokenA || !tokenB || !tokenPattern.test(tokenA) || !tokenPattern.test(tokenB) || tokenA === tokenB) {
    throw new Error('Configure two distinct P2 academy credentials of 32–128 characters');
  }
  const reportTokenA = env.P2_ACADEMY_001_REPORT_TOKEN || undefined;
  const reportTokenB = env.P2_ACADEMY_002_REPORT_TOKEN || undefined;
  const tokens = [tokenA, tokenB, ...[reportTokenA, reportTokenB].filter(token => token !== undefined)];
  if (tokens.some(token => !tokenPattern.test(token)) || new Set(tokens).size !== tokens.length) {
    throw new Error('Reporting credentials must be 32–128 characters and distinct from all other credentials');
  }
  const database = env.MONGODB_DATABASE ?? 'p2_analytics';
  const topic = env.KAFKA_FINANCIAL_TOPIC ?? 'financial.events.v1';
  const group = env.KAFKA_GROUP_ID ?? 'p2-financial-consumer';
  if (!/^p2_analytics(?:_[a-z0-9]+)?$/.test(database) ||
      !/^financial\.events\.v1(?:\.[a-z0-9]+)?$/.test(topic) ||
      !/^p2-financial-consumer(?:-[a-z0-9]+)?$/.test(group)) {
    throw new Error('Expected dedicated P2 database, topic and consumer group names');
  }
  return {
    host, port, brokers, mongoUri, database, topic, group,
    clientId: env.KAFKA_CLIENT_ID ?? 'p2-analytics',
    tokenA, tokenB, reportTokenA, reportTokenB,
  };
}

export type Settings = ReturnType<typeof loadSettings>;
