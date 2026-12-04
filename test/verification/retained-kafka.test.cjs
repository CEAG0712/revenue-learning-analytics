const assert = require('node:assert/strict');
const { test } = require('node:test');
const { scan, compareScans, readPartitions } = require('../../scripts/retained-kafka.cjs');

const topic = 'financial.events.v1.fixture';
const positions = { [topic]: [{ partition: 0, low: '0', high: '1' }] };
const fingerprint = 'a'.repeat(64);
const retained = { partitions: [{ topic, partition: 0, reached: '1', digests: [fingerprint] }] };

test('a group disappearing during Fetch leaves complete record evidence and a strict inventory failure', async () => {
  let groups = ['empty', 'settled'];
  const result = await scan({
    snapshot: async () => ({
      groups,
      positions,
      commits: { settled: [{ topic, partition: 0, offset: '1' }], empty: [] },
    }),
    readRecords: async expected => {
      assert.deepEqual(expected, positions);
      groups = ['settled'];
      return retained;
    },
  });
  assert.deepEqual(result.groupInventory, { complete: true, added: [], removed: ['empty'] });
  assert.deepEqual(result.committedOffsets, { changed: [], missing: [], complete: true });
  assert.equal(result.recordCoverage.complete, true);
  assert.deepEqual(result.records, retained);
  assert.equal(result.ok, false);
});

function fixture({ commit = '1', high = '1', digest = fingerprint } = {}) {
  return {
    groups: ['settled'],
    positions: { [topic]: [{ partition: 0, low: '0', high }] },
    commits: { settled: [{ topic, partition: 0, offset: commit }] },
    records: { partitions: [{ topic, partition: 0, reached: high, digests: [digest] }] },
  };
}

function capture(before = fixture(), after = before) {
  return scan({ snapshot: async prior => prior ? after : before, readRecords: async () => before.records });
}

test('unchanged snapshots and record fingerprints pass', async () => {
  const before = await capture();
  const after = await capture();
  assert.equal(before.ok, true);
  const comparison = compareScans(before, after);
  assert.equal(comparison.ok, true);
  assert.deepEqual(comparison.recordComparison, { changed: [], unavailable: [], complete: true });
});

test('a changed committed position fails independently of stable records and inventory', async () => {
  const result = await capture(fixture(), fixture({ commit: '0' }));
  assert.equal(result.ok, false);
  assert.deepEqual(result.committedOffsets.changed, ['settled']);
  assert.deepEqual(result.groupInventory.removed, []);
  assert.equal(result.recordCoverage.complete, true);
});

test('a changed partition boundary fails independently of the records captured in the opening range', async () => {
  const result = await capture(fixture(), fixture({ high: '2' }));
  assert.equal(result.ok, false);
  assert.deepEqual(result.financialPositions.changed, [topic]);
  assert.equal(result.recordCoverage.complete, true);
});

test('an unavailable offset observation fails while the record scan completes', async () => {
  const missing = { ...fixture(), commits: { settled: null } };
  const result = await capture(missing, fixture());
  assert.equal(result.ok, false);
  assert.deepEqual(result.committedOffsets, { changed: [], missing: ['settled'], complete: false });
  assert.equal(result.recordCoverage.complete, true);
});

test('a missing closing group inventory does not prevent financial observations', async () => {
  const result = await capture(fixture(), { ...fixture(), groups: null });
  assert.equal(result.ok, false);
  assert.equal(result.groupInventory.complete, false);
  assert.equal(result.financialPositions.complete, true);
  assert.equal(result.recordCoverage.complete, true);
});

test('record differences fail comparison even when positions and offsets match', async () => {
  const comparison = compareScans(await capture(), await capture(fixture({ digest: 'b'.repeat(64) })));
  assert.equal(comparison.ok, false);
  assert.deepEqual(comparison.recordComparison.changed, [`${topic}:0`]);
  assert.deepEqual(comparison.financialPositions.changed, []);
  assert.deepEqual(comparison.committedOffsets.changed, []);
});

test('a fixture group committing to an original topic fails comparison', async () => {
  const before = fixture();
  const group = 'p2-financial-consumer-0123456789ab';
  const after = {
    ...before,
    groups: [...before.groups, group],
    commits: { ...before.commits, [group]: before.commits.settled },
  };
  const comparison = compareScans(await capture(before), await capture(after));
  assert.deepEqual(comparison.committedOffsets.changed, [group]);
  assert.equal(comparison.ok, false);
});

test('record request and count bounds produce incomplete scans', async () => {
  const before = fixture({ high: '2' });
  for (const limits of [{ maxRequests: 1 }, { maxRecords: 1 }]) {
    const records = await readPartitions(before.positions, async (_topic, _partition, offset) => [{ offset }], limits);
    const result = await capture({ ...before, records });
    assert.equal(result.ok, false);
    assert.equal(result.recordCoverage.complete, false);
    assert.equal(records.partitions[0].error, 'scan bound reached');
    assert.equal(compareScans(result, result).recordComparison.complete, false);
  }
});

test('a Fetch that returns after the deadline cannot complete the scan', async () => {
  let time = 0;
  const records = await readPartitions(positions, async () => {
    time = 10;
    return [{ offset: '0' }];
  }, { now: () => time, maxMs: 10 });
  assert.equal(records.partitions[0].error, 'scan deadline reached during Fetch');
  assert.equal((await capture({ ...fixture(), records })).recordCoverage.complete, false);
});

test('missing partitions and gaps in observed offsets cannot complete a scan', async () => {
  const result = await capture({ ...fixture(), records: { partitions: [] } });
  assert.equal(result.recordCoverage.complete, false);
  const records = await readPartitions(positions, async () => [{ offset: '1' }]);
  assert.equal(records.partitions[0].error, 'missing record offset');
  assert.equal((await capture({ ...fixture(), records })).recordCoverage.complete, false);
});

test('direct reads return a stable decoded-message fingerprint', async () => {
  const read = async (_topic, _partition, offset) => [{ offset, key: Buffer.from('key'), timestamp: 5n }];
  const first = await readPartitions(positions, read);
  const second = await readPartitions(positions, read);
  assert.deepEqual(first, second);
  assert.equal(first.partitions[0].digests[0].length, 64);
  assert.equal((await capture({ ...fixture(), records: first })).ok, true);
});
