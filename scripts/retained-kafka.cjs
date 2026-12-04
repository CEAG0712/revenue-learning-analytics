const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { isDeepStrictEqual } = require('node:util');

const isFinancialTopic = name => /^financial\.events\.v1(?:\.|$)/.test(name);
const partitionKey = ({ topic, partition }) => `${topic}:${partition}`;

function compareInventory(before, after) {
  if (!before || !after) return { complete: false };
  return {
    complete: true,
    added: after.filter(name => !before.includes(name)),
    removed: before.filter(name => !after.includes(name)),
  };
}

function compareCommits(before, after, originalTopics) {
  const changed = [];
  const missing = [];
  const groups = new Set([...Object.keys(before.commits), ...Object.keys(after.commits)]);
  for (const group of [...groups].sort()) {
    const opening = before.commits[group];
    const closing = after.commits[group];
    if (opening === null || closing === null ||
        (!opening && before.groups?.includes(group)) || (!closing && after.groups?.includes(group))) {
      missing.push(group);
      continue;
    }
    // A new fixture group may commit to its own topic, but never to an original topic.
    const observed = opening || !originalTopics ? closing : closing?.filter(entry => originalTopics.includes(entry.topic));
    if (!isDeepStrictEqual(opening ?? [], observed ?? [])) changed.push(group);
  }
  return { changed, missing, complete: !!before.groups && !!after.groups && missing.length === 0 };
}

function comparePositions(before, after, allowAdditions = false) {
  const topics = compareInventory(before && Object.keys(before), after && Object.keys(after));
  const changed = [];
  if (!topics.complete) return { ...topics, changed };
  let complete = true;
  const scope = allowAdditions ? Object.keys(before) : [...new Set([...Object.keys(before), ...Object.keys(after)])];
  for (const topic of scope) {
    if (before[topic] === null || after[topic] === null) complete = false;
    if (!isDeepStrictEqual(before[topic], after[topic])) changed.push(topic);
  }
  return { ...topics, complete, changed };
}

function coverage(positions, records) {
  const incomplete = [];
  const observed = new Map(records.partitions.map(part => [partitionKey(part), part]));
  for (const [topic, partitions] of Object.entries(positions ?? {})) {
    if (!partitions) {
      incomplete.push(topic);
      continue;
    }
    for (const { partition, low, high } of partitions) {
      const key = partitionKey({ topic, partition });
      const observation = observed.get(key);
      if (!observation || observation.error || observation.reached !== high ||
          BigInt(observation.digests.length) !== BigInt(high) - BigInt(low)) incomplete.push(key);
      observed.delete(key);
    }
  }
  incomplete.push(...observed.keys());
  return {
    complete: !!positions && !records.error && incomplete.length === 0 &&
      new Set(records.partitions.map(partitionKey)).size === records.partitions.length,
    incomplete,
  };
}

async function scan({ snapshot, readRecords }) {
  const before = await snapshot();
  const records = await readRecords(before.positions);
  const after = await snapshot(Object.keys(before.commits));
  const groupInventory = compareInventory(before.groups, after.groups);
  const committedOffsets = compareCommits(before, after);
  const financialPositions = comparePositions(before.positions, after.positions);
  const recordCoverage = coverage(before.positions, records);
  const ok = groupInventory.complete && !groupInventory.added.length && !groupInventory.removed.length &&
    committedOffsets.complete && !committedOffsets.changed.length &&
    financialPositions.complete && !financialPositions.changed.length && recordCoverage.complete;
  return { before, after, records, groupInventory, committedOffsets, financialPositions, recordCoverage, ok };
}

function compareScans(before, after) {
  const groupInventory = compareInventory(before.before.groups, after.before.groups);
  const originalTopics = Object.keys(before.before.positions ?? {});
  const committedOffsets = compareCommits(before.before, after.before, originalTopics);
  const financialPositions = comparePositions(before.before.positions, after.before.positions, true);
  const observed = new Map(after.records.partitions.map(part => [partitionKey(part), part]));
  const changedRecords = [];
  const unavailableRecords = [];
  for (const partition of before.records.partitions) {
    const key = partitionKey(partition);
    const other = observed.get(key);
    if (!other || partition.error || other.error) unavailableRecords.push(key);
    else if (!isDeepStrictEqual(partition.digests, other.digests)) changedRecords.push(key);
  }
  const recordComparison = {
    changed: changedRecords,
    unavailable: unavailableRecords,
    complete: before.recordCoverage.complete && after.recordCoverage.complete && unavailableRecords.length === 0,
  };
  // Only isolated fixture additions are expected between regression snapshots.
  const unexpectedAdditions = [
    ...(groupInventory.added ?? []).filter(name => !/^p2-financial-consumer-[0-9a-f]{12}$/.test(name)),
    ...(financialPositions.added ?? []).filter(name => !/^financial\.events\.v1\.[0-9a-f]{12}$/.test(name)),
  ];
  const ok = before.ok && after.ok && groupInventory.complete && !groupInventory.removed.length &&
    !unexpectedAdditions.length && committedOffsets.complete && !committedOffsets.changed.length &&
    financialPositions.complete && !financialPositions.changed.length &&
    recordComparison.complete && !recordComparison.changed.length;
  return {
    groupInventory, committedOffsets, financialPositions, recordComparison, unexpectedAdditions,
    scansPassed: { before: before.ok, after: after.ok }, ok,
  };
}

async function readPartitions(positions, fetchMessages, {
  now = Date.now, maxMs = 30_000, maxRequests = 100, maxRecords = 10_000,
} = {}) {
  const deadline = now() + maxMs;
  const partitions = [];
  let requests = 0;
  let records = 0;
  for (const [topic, ranges] of Object.entries(positions ?? {})) {
    for (const { partition, low, high } of ranges ?? []) {
      let cursor = BigInt(low);
      const end = BigInt(high);
      const digests = [];
      let error;
      while (cursor < end && !error) {
        if (now() >= deadline || requests >= maxRequests || records >= maxRecords) {
          error = 'scan bound reached';
          break;
        }
        let messages;
        try {
          requests++;
          messages = await fetchMessages(topic, partition, cursor.toString());
        } catch (failure) {
          error = failure.type ?? failure.name;
          break;
        }
        if (now() >= deadline) {
          error = 'scan deadline reached during Fetch';
          break;
        }
        const start = cursor;
        for (const message of messages) {
          if (cursor === end || records === maxRecords) break;
          if (BigInt(message.offset) !== cursor) {
            error = 'missing record offset';
            break;
          }
          const decoded = JSON.stringify(message, (_key, value) => typeof value === 'bigint' ? value.toString() : value);
          digests.push(createHash('sha256').update(decoded).digest('hex'));
          cursor++;
          records++;
        }
        if (cursor === start) error ??= 'no records returned before partition end';
      }
      partitions.push({ topic, partition, reached: cursor.toString(), digests, ...(error && { error }) });
    }
  }
  return { requests, records, partitions };
}

async function liveScan() {
  const { Kafka, logLevel } = require('kafkajs');
  if (require('kafkajs/package.json').version !== '2.2.4') throw Error('Requires KafkaJS 2.2.4');
  const kafka = new Kafka({
    brokers: ['127.0.0.1:19092'], clientId: 'p2-retained-readonly',
    connectionTimeout: 3000, requestTimeout: 4000, retry: { retries: 1 }, logLevel: logLevel.NOTHING,
  });
  const admin = kafka.admin();
  // KafkaJS has no public raw Fetch API. This pinned adapter creates no consumer.
  const createCluster = Object.getOwnPropertySymbols(kafka).find(
    symbol => symbol.description === 'private:Kafka:createCluster',
  );
  const cluster = kafka[createCluster]({ allowAutoTopicCreation: false });

  async function snapshot(previousGroups = []) {
    const errors = {};
    async function observe(scope, read) {
      try {
        return await read();
      } catch (failure) {
        errors[scope] = failure.type ?? failure.name;
        return null;
      }
    }
    const topics = await observe('topics', async () => (await admin.listTopics()).filter(isFinancialTopic).sort());
    const groups = await observe('groups', async () =>
      [...new Set((await admin.listGroups()).groups.map(group => group.groupId))].sort());
    const positions = topics && Object.fromEntries(await Promise.all(topics.map(async topic => [
      topic, await observe(topic, async () => (await admin.fetchTopicOffsets(topic))
        .map(({ partition, low, high }) => ({ partition, low, high })).sort((a, b) => a.partition - b.partition)),
    ])));
    const commits = Object.fromEntries(await Promise.all([...new Set([...(groups ?? []), ...previousGroups])]
      .sort().map(async group => [group, await observe(group, async () => {
        const offsets = await admin.fetchOffsets({ groupId: group, resolveOffsets: false });
        return offsets.filter(entry => isFinancialTopic(entry.topic)).flatMap(({ topic, partitions }) => partitions
          .filter(({ offset }) => BigInt(offset) >= 0n)
          .map(({ partition, offset }) => ({ topic, partition, offset })))
          .sort((a, b) => a.topic.localeCompare(b.topic) || a.partition - b.partition);
      })])));
    return { groups, positions, commits, errors };
  }

  async function fetchMessages(topic, partition, fetchOffset) {
    await cluster.addTargetTopic(topic);
    const metadata = cluster.findTopicPartitionMetadata(topic).find(entry => entry.partitionId === partition);
    const broker = await cluster.findBroker({ nodeId: metadata.leader });
    const { responses } = await broker.fetch({
      isolationLevel: 0, maxWaitTime: 250, maxBytes: 1024 * 1024,
      topics: [{ topic, partitions: [{ partition, fetchOffset, maxBytes: 1024 * 1024 }] }],
    });
    const observation = responses.find(entry => entry.topicName === topic)?.partitions
      .find(entry => entry.partition === partition);
    if (!observation || observation.errorCode !== 0 || !Array.isArray(observation.messages)) {
      throw Error('Missing successful Fetch observation');
    }
    return observation.messages;
  }

  try {
    await admin.connect();
    await cluster.connect();
    return await scan({ snapshot, readRecords: positions => readPartitions(positions, fetchMessages) });
  } finally {
    await Promise.all([admin.disconnect(), cluster.disconnect()]);
  }
}

async function main([mode, before, after]) {
  let report;
  if (mode === 'scan' && !before) report = await liveScan();
  else if (mode === 'compare' && before && after) {
    report = compareScans(...[before, after].map(path => JSON.parse(readFileSync(path, 'utf8'))));
  } else {
    throw Error('Usage: node scripts/retained-kafka.cjs scan | compare BEFORE.json AFTER.json');
  }
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exitCode = 1;
}

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});

module.exports = { scan, compareScans, readPartitions };
