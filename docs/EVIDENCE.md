# Evidence

Baseline on December 1, 2026 (America/Panama) is the uncommitted P2 working
tree on an unborn main branch. See the architecture decision record for
DEC-P2-001 through DEC-P2-005. Labels: VERIFIED, PARTIAL, SIMULATED, DESIGNED,
PLANNED, DEFERRED and BLOCKED.

| Capability / criterion | Command and source | Result and limit |
| --- | --- | --- |
| C8 / AC12 | `pwd -P`, `git init -b main` | VERIFIED. Confirmed the selected P2 workspace and initialized its local repository. |
| C8 / AC12 | `wc -c`, `shasum -a 256`, `cmp` for `docs/architecture/application-architecture.svg` | VERIFIED. Size, expected SHA-256 and byte-for-byte equivalence with the downloaded original. |
| C3 / AC11 | Official Node.js archive and `SHASUMS256.txt`, `shasum -a 256 -c`, local binary version commands | VERIFIED on Darwin ARM64. Archive SHA-256 `4826b81554389e505b393282725544a0dbf3604701d6a1f3701810632200c017`, Node.js 24.23.0, npm 11.21.3. |
| C3 / AC11 | `docker info`, `docker ps`, prior `docker buildx imagetools inspect` | VERIFIED metadata on Docker Engine 29.9.3, Linux ARM64. Both approved indexes contain ARM64 and AMD64 Linux child manifests. Existing PostgreSQL and pgAdmin workloads were observed. Runtime and integration verification pending. |
| C8 / AC12 | `npm install --strict-peer-deps --ignore-scripts --no-fund --no-audit`, `npm ls --depth=0`, `npm audit --json`, `npm audit --omit=dev` | PARTIAL. Installed the exact direct candidates under the pinned runtime and generated lockfile v3. Runtime audit returned zero findings. Full audit exited 1 with 18 moderate dependency-tree entries, all attributable to development-only Jest paths through glob, minimatch or test-exclude. The three distinct advisories involve file traversal or matching resource use. Test patterns and source in this checkpoint are controlled, and the development packages are outside request and worker execution. Advisory references are below. |
| C3 / AC11 | `npm run preflight`, `docker compose config --quiet`, `bash scripts/infra.sh up` | VERIFIED after correcting the Kafka topic command. First launch pulled both approved index digests and passed the broker API check. The topic tool rejected an API timeout below the default request timeout. Configured 5,000 ms request and 10,000 ms API timeouts. The subsequent run created the three-partition topic with replication factor one and verified MongoDB 7.0.48 as writable `rs0` primary. |
| C3, C7 / AC11 | Direct pinned Node.js MongoClient `hello`, then `npm run test:integration` | VERIFIED locally. The original Jest wrapper failed with missing driver handshake metadata. Plain Node.js 24.23.0 connected successfully using driver 7.9.1. The live suites use Node's test runner, with the Jest unit suite and Supertest HTTP client retained. Driver and broker pins are unchanged. KafkaJS emits a Node.js negative timer warning from its request queue, and the observed protocol checks succeed. |
| C3 / AC11 | `npm run test:integration`, `test/integration/dependencies.test.ts` | VERIFIED. Kafka advertised `127.0.0.1:19092`. Three partitions had leader 1 and one in-sync replica each. MongoDB 7.0.48 committed two documents across two collections and returned no documents from an aborted transaction in the isolated test database. Final probe database was `p2_analytics_06bd22a47208`. This probes transaction feasibility and does not exercise financial state transitions. |

Security scope includes the vendor's November 10 MongoDB advisory and the
approved 7.0.48 patch. The production dependency report describes npm's
advisory inventory at execution. Both Linux architectures were verified at
the registry. Only ARM64 containers ran locally. No full image package scan,
production authentication, transport encryption or remote CI run is asserted.

- [glob traversal advisory](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4)
- [glob resource use advisory](https://github.com/advisories/GHSA-qxr8-q827-836c)
- [minimatch resource use advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249)
- [MongoDB driver Jest compatibility record](https://jira.mongodb.org/browse/NODE-7832)
- [MongoDB server alerts](https://www.mongodb.com/resources/products/alerts)

## Guided integration checkpoint

| Capability / criterion | Command and source | Result and limit |
| --- | --- | --- |
| C3 / AC11 | `bash scripts/install-node.sh`, `npm ci --strict-peer-deps --ignore-scripts --no-fund --no-audit`, `shasum -a 256 --check .runtime/lockfile.sha256` | VERIFIED. The reusable runtime installer verified the pinned Darwin ARM64 checksum. Clean lockfile installation installed 422 packages. Lockfile SHA-256 remained `35051cb3011215899fbedbfc979b60a093d9eddc103083a45a228f4fc4089bcf`. |
| C3 / AC11 | Repeat `bash scripts/infra.sh up`, `docker compose exec -T kafka sh -c 'id && test -w /var/lib/kafka/data && ls -ld /var/lib/kafka/data'`, `docker compose ps` | VERIFIED. Existing topic and replica set validated, broker 4.3.2 and database 7.0.48 reported. Kafka ran as appuser UID 1000 and could write its persistent volume. Published host ports were 127.0.0.1:19092 and 127.0.0.1:27018. |
| C1/C2/C3/C7 / AC10/AC11 | `npm start`, host HTTP and observer probe. `EventsController.admit`, `FinancialPipeline.publish`, `FinancialPipeline.persistThenCommit`. | VERIFIED. Port 3000 became ready, the approved fixture returned 202, and `p2_analytics.purchase_integration_records` held `["academy_001","payments","evt_001"]` for 10,000 USD minor units. `financial.events.v1` partition 0, record offset 0, group `p2-financial-consumer` committed 1. `.runtime/host-smoke.log` records assignment, durable persistence, offset commit and the consumer stop in order. Signal was SIGINT. |
| C1/C2/C3/C7 / AC5/AC10/AC11 | `npm run test:e2e`, `test/e2e/admission.test.ts` | VERIFIED locally. On topic `financial.events.v1.faea3bff3340`, rejected cases returned 401, 403, and 400 with no broker offset delta. Approval returned 202 and preserved the canonical event. Group assignment was [0, 1, 2]. An immutable conflict at partition 0/offset 1 and a following record left committed position 1 while the broker high offset reached 3. Only the original record remained. A prior run with a generic error retried and timed out waiting for the stop. The final implementation classifies immutable conflicts as non-retriable. No conflict quarantine or recovery workflow is claimed. |
| C8 / AC12 | `npm run typecheck`, `npm run build`, `npm run test:unit`, `npm run test:integration`, `npm run test:e2e` | VERIFIED locally. Type check and build passed. Unit 12 passed, dependency integration 2 passed, end-to-end 1 passed. The first direct unit run exposed missing decorator metadata initialization, resolved by importing reflect-metadata at the purchase validation boundary. |
| C8 / AC12 | `ruby -ryaml` parse of `.github/workflows/p2-t01.yml` | VERIFIED YAML structure. The checkout action is pinned to GitHub's v7.0.1 commit. The manual workflow uses the same Node/npm installer and Compose configuration, with AMD64 Linux images available at both pinned indexes. Remote execution is unobserved. |

## Acceptance evidence matrix

| Capability | Acceptance criterion | Status and next action |
| --- | --- | --- |
| C4/C5 | AC1 · confirmed $100 | DEFERRED revenue contribution. The fixture's durable integration record contains 10,000 USD minor units. |
| C4 | AC2 · duplicate purchase | DEFERRED financial deduplication by purchase identity. |
| C4/C5 | AC3 · $30 refund leaves $70 | DEFERRED refund processing and authorized net reporting. |
| C4 | AC4 · duplicate refund | DEFERRED financial deduplication by refund identity. |
| C4/C7 | AC5 · conflicting identities | PARTIAL. The tested event identity conflict leaves one immutable integration record and a blocked offset. Purchase/refund identity conflicts and durable quarantine remain later-ticket scope. |
| C4 | AC6 · refund cap | DEFERRED. The transaction feasibility probe supports later design. |
| C3/C6/C7 | AC7 · interrupted worker | PARTIAL. A failed processing position held offsets. Interruption between a successful write and commit and restart redelivery remain unverified. |
| C6/C8 | AC8 · authorized replay | DEFERRED. |
| C6/C7 | AC9 · delayed refunds | DEFERRED. |
| C1/C5 | AC10 · cross-tenant access | PARTIAL. Submission was rejected before broker admission. Reporting remains deferred. |
| C2/C3/C7 | AC11 · real reproducible integration | VERIFIED locally on Docker Linux ARM64. Integration and end-to-end proof recorded above. |
| C8 | AC12 · regression, CI, docs and practice | PARTIAL. Local regression and documentation are recorded. Mission 13 guided coding and Mission 14 guided debugging are complete. Independent proficiency and observed remote CI remain open. |

At the guided integration checkpoint, the next action was the coding handoff.
Pending portfolio source assets are listed in the architecture record.

Shutdown evidence on the same uncommitted baseline. `bash scripts/infra.sh stop`
exited 0. Compose reported Kafka exit 143 after its termination signal and
MongoDB exit 0. `docker volume inspect` confirmed both named P2 volumes still
exist. `docker ps` showed the same PostgreSQL and pgAdmin workloads running.
This verifies local shutdown with retained volume metadata.

Recorded work window on December 1, 2026 in Panama was 11:59:44–12:14:09,
14 minutes 25 seconds AI-assisted through the service shutdown checkpoint.
Including prior preflight, cumulative recorded AI-assisted time was 17 minutes
50 seconds. Learner time was zero. Remaining through that checkpoint was 132
minutes 10 seconds for P2-T01 and 582 minutes 10 seconds overall.

## Mission 13 GREEN

**VERIFIED · C1/C8 · AC12.** The learner reported guided RED with 17 passing
tests and an expected failure for a 33-character campaign identifier. GREEN
was verified on the uncommitted P2 working tree on macOS ARM64 using
project-local Node.js 24.23.0 and npm 11.21.3.

The direct `diff -u` of the saved source against
`src/events/purchase-event.ts` showed only these changes.

```diff
 const identifier = /^[A-Za-z0-9_-]{1,64}$/;
+const campaignIdentifier = /^[A-Za-z0-9_-]{1,32}$/;

   @IsString()
-  @Matches(identifier)
+  @Matches(campaignIdentifier)
   campaignId!: string;
```

Before source SHA-256 was `b514ebbeee824c667add6fd8748549ea70891c717f5aabe82e62d19152dd67bc`.
After source SHA-256 is `5e839e648d8425f056fb74b6e839094a529a9a1c75db94899b1bd6e572c79fe1`.
`shasum -a 256 -c` confirmed the learner test file retained SHA-256
`34b026158cecb8208ccf508cc49eb8425dfac60c156c0ab837091d629ac64d9d`.

| Command or check | Observed result |
| --- | --- |
| `npm run typecheck` | Exit 0. |
| `npm run test:unit -- --verbose` and `npm run test:unit` | Both exited 0 with 18 passed, 0 failed. Existing financial validation assertions passed. |
| Node assertions against compiled `parsePurchaseEvent` | Campaign identifiers accepted at 1 and 32, rejected at 0 and 33, and rejected with a space or newline. Purchase, event and tenant identifiers accepted at 64 and rejected at 65. |

AI-assisted guided practice. Scope is unit-level validation. Broker and
database services were not needed. Any previously queued 33–64 character
campaign identifiers would now fail the shared parser. Existing broker
backlog compatibility was outside this exercise. P2-T01 acceptance was
pending at this checkpoint.

Mission 13 recorded AI-assisted time from 12:33:26 to 12:34:46 on December 1 in Panama was 1m 20s. Cumulative recorded AI-assisted time is 19m 10s. Remaining recorded allocation is 130m 50s for P2-T01 and 580m 50s overall. Learner RED elapsed time was not supplied and is excluded from this budget update.

## Mission 14 guided debugging closeout

**VERIFIED from learner-supplied terminal evidence · C3/C7/C8 · AC11/AC12.**
The learner ran the read-only Kafka Admin topic description for
`financial.events.v1`. The source reference is the topic description in
`scripts/infra.sh`. The working tree has an unborn `main`. This exercise
required no application source changes, and the assistant reviewed the provided
output without repeating the commands. Learner elapsed time is unreported.

| Learner action and configuration | Observed result |
| --- | --- |
| Describe `financial.events.v1` with `request.timeout.ms=5000` and `default.api.timeout.ms=3000`. | `Failed to create new KafkaAdminClient`. `ConfigException: The specified value of default.api.timeout.ms must be no smaller than the value of request.timeout.ms.` Stack entries were `KafkaAdminClient.configureDefaultApiTimeoutMs` line 657 and the constructor line 616. |
| Repeat with `request.timeout.ms=5000` and `default.api.timeout.ms=10000`. | Topic `financial.events.v1`, topic ID `ZhzZIUjgTfmofKFtnaHVLg`, partition count 3, replication factor 1 and `min.insync.replicas=1`. Partitions 0, 1 and 2 each showed broker 1 as leader, replica and in-sync replica. |
| `docker compose stop kafka`, followed by `docker compose ps -a`. | Kafka `Exited (143)` after the intentional stop. MongoDB `Exited (0)`. |

The invalid timeout pair failed in client construction before a topic
description could be issued. The corrected description proves the admin
client could read the topic metadata. The exercise had no before-and-after
comparison of financial records or consumer offsets. It establishes guided
hands-on debugging completion. Independent debugging proficiency is unassessed.

## Mission 15 engineering review

**Recommendation: ACCEPT WITH CAVEATS for the bounded local foundation.**
At this review checkpoint, the owner gate was open. The acceptance matrix above records all twelve
project criteria. AC11 has local live evidence, AC5/AC7/AC10/AC12 have partial
evidence, and AC1–AC4, AC6, AC8 and AC9 remain deferred.

| Capability | Evidence at the owner gate |
| --- | --- |
| C1 · Intake and authority | VERIFIED locally. Scoped producer credential, invalid input rejection and cross-tenant submission rejection. Mission 13's simulated campaign limit passed 18/18 unit tests and type checking. Reporting authorization remains deferred. |
| C2 · Durable admission | VERIFIED locally. HTTP 202 followed real Kafka publication acknowledgment for the synthetic purchase. |
| C3 · Capacity and processing ownership | VERIFIED local assignment, MongoDB persistence and subsequent offset advancement. PARTIAL for failure recovery. Production capacity remains DESIGNED and modeled. |
| C4 · Financial execution | DEFERRED. A durable fixture record and narrow event identity check exist. Purchase/refund deduplication, refund caps and ledger effects need later evidence. |
| C5 · Reporting and freshness | DESIGNED. Financial aggregation, authorized reports and freshness measurements are deferred. |
| C6 · Replay, delayed-event recovery and reconciliation | DEFERRED. The unfinished-offset test contributes partial AC7 evidence. Authorized replay, restart redelivery and delayed-event reconciliation require separate verification. |
| C7 · Observability and diagnosis | VERIFIED locally for group assignment, persistence/commit logs, unfinished-position behavior and guided Kafka admin diagnosis. Production monitoring remains DESIGNED. |
| C8 · Outcome and audit | PARTIAL. Local evidence, simulated exercises and review records are present. Remote CI and independent proficiency remain unobserved. |

The live path used Kafka 4.3.2 and MongoDB 7.0.48 on Docker Linux ARM64.
It demonstrated Kafka publication, assignment and consumption, MongoDB
persistence before offset advancement and isolated transaction commit and
abort. That run predates Mission 13's shared parser change. The refreshed
verification was unit-level. A previously queued 33–64 character campaign
identifier can now fail consumer validation. Backlog compatibility remains
unverified.

The recorded runtime npm audit found zero advisories and the full audit
reported 18 moderate development dependency-tree entries in Jest paths.
Those findings are point-in-time results. MongoDB 7.0.48 was selected for
the recorded vendor advisory. Full image security scanning remains unverified.
The workflow is PLANNED for separately authorized manual remote execution.
Its definition is present in the uncommitted working tree, with parsed YAML
and Linux AMD64 image manifests verified previously. Remote execution and
runner behavior have no observed result.

The primary architecture SVG is VERIFIED byte-exact and appears in the
README. The eight screens preserve the DESIGNED production scope. Both
original AWS views and the approved delivery/recovery and financial
processing diagrams remain missing. Local services use a single failure
domain, plaintext Kafka and unauthenticated MongoDB on loopback. Production
identity, encryption, deployment, scale, availability, restore, recovery and
business gains remain unverified. The purchase fixture and training scenario
are SIMULATED. Production service topology remains DESIGNED.

Effort attribution is recorded separately. The learner performed guided RED
and guided hands-on diagnosis. AI implemented and verified GREEN and
consolidated the review. Neither exercise establishes independent coding or
debugging proficiency. Learner elapsed time for Missions 13 and 14 is
unreported. The acceptance recommendation does not change ticket state.

Mission 14 closeout and Mission 15 documentation review recorded 1m 27s AI-assisted time from 12:46:21 to 12:47:48 on December 1 in Panama. Cumulative recorded AI-assisted time is 20m 37s. Remaining recorded allocation is 129m 23s for P2-T01 and 579m 23s overall. These balances exclude the unreported learner RED and debugging time.

## Final owner acceptance

**VERIFIED · C8 / AC12.** On December 1, 2026 (America/Panama), the owner
explicitly approved **ACCEPT WITH CAVEATS** for the bounded local P2-T01
foundation and directed that Day 2 and Missions 1–15 be recorded as complete
within approved scope. The source of authority is the owner's final
acceptance message. The baseline is the uncommitted P2 working tree.
The acceptance applies to the ticket scope. The C1–C8 and AC1–AC12 evidence
classifications above continue to apply. This was a documentation closeout.

| Caveat carried forward | Status at closeout |
| --- | --- |
| Current-baseline live integration regression and backlog compatibility after the campaign identifier validation change | **PENDING · PLANNED for the P2-T02 entry gate.** The prior live integration remains VERIFIED for its earlier baseline. Mission 13 provides current unit evidence. |
| Independent coding and debugging proficiency | **UNASSESSED.** Guided practice is recorded. Learner elapsed time is unreported. |
| Development dependency advisories and full image security scanning | **OPEN.** The point-in-time advisory counts are preserved. Full image scanning remains unverified. |
| Remote continuous integration execution | **UNVERIFIED.** The local workflow definition is prepared. |
| Original architecture assets | **OUTSTANDING.** The primary scalable vector graphics (SVG) file is VERIFIED byte-exact. Both original Amazon Web Services (AWS) views and the approved delivery/recovery and financial processing diagrams remain missing. |
| Refunds, deterministic financial ledger processing, reporting and replay | **DEFERRED.** Existing integration evidence covers the synthetic purchase fixture and its durable processing position. |
| Production readiness and business impact | **UNVERIFIED.** The architecture remains DESIGNED and the capacity and business targets remain modeled. |

The next eligible work is the Day 3 entry gate under separate authorization.
The original 600-minute budget and approved implementation, architecture and
technology scope remain in force.

Owner acceptance documentation recorded 1m 02s of AI-assisted time from 12:49:11 to 12:50:13 on December 1 in Panama. Cumulative recorded AI-assisted time is 21m 39s. The recorded balance at closeout is 128m 21s of the Day 2 allocation and 578m 21s overall. These balances exclude unreported learner elapsed time. Day 3 retains its 150-minute allocation.

## Day 3 entry gate verification

December 2, 2026 in America/Panama. The owner authorized the two
investigations. Before edits, `git status --short --branch` returned only
`## main...origin/main` and `git rev-parse HEAD` returned
`7195fbb69eea244d031c6cf9ed9066fcf04dd902`. The origin was
`https://github.com/CEAG0712/revenue-learning-analytics.git`. Historical
Day 2 evidence above refers to its original baseline. P2-T02 remains pending.

The academy purchase responsibility maps directly to C1–C3, C7 and C8
and provides bounded C4/C6 evidence for event conflicts and unfinished
positions. C5 remains designed. The approved source, financial invariants,
architecture assets, retained input and existing group positions were
preserved. The focused changes are the endpoint assertions in
`test/e2e/admission.test.ts` and the isolated probe in
`test/day3/campaign-compatibility.test.ts`. The documentation checkpoint
is in PROGRESS.md, EVIDENCE.md and HANDOFF.md. The owner review bounds all
corrective implementation and ticket-state changes.

### Commands and environment

Darwin ARM64 host, Docker Desktop 4.99.0, Docker Engine 29.9.3 (Linux ARM64),
Compose v5.7.0, Node.js 24.23.0, npm 11.21.3, KafkaJS 2.2.4, pinned Kafka
4.3.2 and MongoDB 7.0.48. The pinned lockfile matched SHA-256
`35051cb3011215899fbedbfc979b60a093d9eddc103083a45a228f4fc4089bcf`.
Kafka and MongoDB used loopback ports 19092 and 27018. Apps in the tests
bound ephemeral loopback ports using generated local credentials.
Port 3000 had no listener during preflight.

```bash
git status --short --branch
git rev-parse HEAD
git remote get-url origin
uname -sm
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
export npm_config_cache="$PWD/.runtime/npm-cache"
node --version
npm --version
shasum -a 256 -c .runtime/lockfile.sha256
docker compose ps -a
docker version
docker compose version
docker compose config --quiet
docker volume ls --filter label=com.docker.compose.project=p2-revenue-learning-analytics
docker compose ps -aq
docker compose start kafka mongodb
docker compose ps -a
node .runtime/day3/retained-scan.cjs 2>&1 | tee .runtime/day3/retained-before.log
(npm run typecheck && npm run test:unit && npm run test:integration && npm run test:e2e) 2>&1 | tee .runtime/day3/live-regression.log
(npm run build && node --test dist/test/day3/campaign-compatibility.test.js) 2>&1 | tee .runtime/day3/campaign-compatibility.log
node .runtime/day3/retained-scan.cjs .runtime/day3/retained-before.log > .runtime/day3/retained-after.log 2>&1
```

Inspected `package.json`, `scripts/infra.sh`, `scripts/preflight.sh`,
`compose.yaml`, the runbook and the application, fixtures and assertions
before running the relevant commands. Direct Compose `start` preserved
the existing containers and their configuration. The startup script's
`up` path includes Compose reconciliation and create-or-initialize operations.
The sandbox denied Docker socket and local Node loopback access. The
inspected commands completed with scoped escalation. The optional
container tooling check found Java 21 and exited 127 at `command -v jshell`.
The scan used the pinned host KafkaJS client.

### Gate 2 retained snapshot, before creating any Day 3 fixtures

The local scan used KafkaJS Admin topic listing, group listing, ListOffsets
and OffsetFetch with resolution disabled. It fetched directly from each
partition leader using KafkaJS 2.2.4's internal broker Fetch path. The
fetches used explicit positions, read-uncommitted isolation, a 250 ms broker
wait and a 1 MiB fetch size request. Global scan caps were 30 seconds,
100 fetches and 10,000 records, with a 4-second Kafka request timeout and one
retry. The scan stopped at the snapshotted high offset, with no consumer
membership, offset commits or resets. Both snapshots agreed. The scan
covered all 15 original partitions and all 11 original offsets in five
nonempty-partition fetches. `__consumer_offsets` was visible in the
inventory and used through the broker's committed-offset API.

| Financial topic | Corresponding processing group | Partition 0 beginning / end / committed next | Historical offsets | Unprocessed offsets |
| --- | --- | --- | --- | --- |
| `financial.events.v1` | `p2-financial-consumer` | 0 / 1 / 1 | 0 | None |
| `financial.events.v1.6ca29e609b04` | `p2-financial-consumer-6ca29e609b04` | 0 / 1 / 1 | 0 | None |
| `financial.events.v1.f5ee718c957c` | `p2-financial-consumer-f5ee718c957c` | 0 / 3 / 1 | 0 | 1–2 |
| `financial.events.v1.f717b01afc8f` | `p2-financial-consumer-f717b01afc8f` | 0 / 3 / 1 | 0 | 1–2 |
| `financial.events.v1.faea3bff3340` | `p2-financial-consumer-faea3bff3340` | 0 / 3 / 1 | 0 | 1–2 |

Every partition 1 and 2 had beginning 0, end 0 and no committed position.
All 11 records were parseable JSON, schema version 1, and contained
a 10-character campaign identifier, consistent with the original
purchase fixture. Zero records had a 33–64 character campaign
identifier. Five records were historical relative to their group commits.
The six unprocessed records were two records each on three previously
isolated test topics. These contained `evt_001` at offset 1 and
`evt_following` at offset 2. Default-topic backlog was zero.
The scan describes local retention at the snapshot. Expired data and
other environments are outside its coverage.

### Gate 1 · PASS

`npm run typecheck` exited 0. Jest reported 18/18 unit tests. The live
dependency suite reported 2/2. The Kafka metadata showed broker/controller
1 at `127.0.0.1:19092` and leader, replica and in-sync replica 1 in all
three partitions. MongoDB reported 7.0.48 and a writable `rs0` primary.
The transaction probe in `p2_analytics_b4cbf8b4b344` observed two committed
documents and zero aborted documents. The live end-to-end suite reported
1/1 in the final run.

| Endpoint input | Output and durable evidence |
| --- | --- |
| No credential with the `academy_001` purchase | HTTP 401. |
| Valid `academy_002` credential with the `academy_001` purchase | HTTP 403. |
| Authorized purchase with `amountMinor: -100` | HTTP 400. |
| Authorized purchase with campaign ID `A` repeated 33 times | HTTP 400. Before and after the four rejected requests, all partition beginning and end offsets were 0. |
| Authorized version 1 `evt_001`, payment source `payments`, purchase `purchase_001`, campaign ID `A` repeated 32 times, 10,000 USD minor units, `2026-12-01T15:00:00Z` | HTTP 202 with `{"status":"admitted","eventId":"evt_001"}`. Source awaits KafkaJS `producer.send` with `acks: -1` and a 5,000 ms send timeout. Real broker position was partition 0, offset 0. Partition ends were [1, 0, 0]. |
| Same identity at 10,001 minor units, then original amount with `evt_following` | Both admissions returned 202. The worker reported `Conflicting immutable event identity` at partition 0 offset 1, stopped, and readiness returned 503. Partition 0 end was 3 and its committed next offset stayed 1. MongoDB held exactly the original record. |

The final topic was `financial.events.v1.4f242793f455`, processing group
`p2-financial-consumer-4f242793f455` and database
`p2_analytics_4f242793f455`. The `purchase_integration_records` collection
held exactly the canonical purchase, with ID
`["academy_001","payments","evt_001"]`, normalized timestamp
`2026-12-01T15:00:00.000Z` and the original 32-character campaign ID.
The configured client write concern in `FinancialPipeline` is
`{ w: 'majority', journal: true }`. The application logged
`integration_record_durable` before `processing_offset_committed` and
Kafka Admin independently returned the committed next position 1. The write
concern evidence is source configuration plus the observed write outcome on
the single-node replica set. The wire command and multi-node durability
remain unmeasured.

### Gate 2 · FAIL

`EventsController.admit` and `FinancialPipeline.persistThenCommit` both
use `parsePurchaseEvent`. The current version 1 campaign regex accepts
1–32 characters from `[A-Za-z0-9_-]`. The earlier shared identifier rule
accepted 1–64. The consumer parses and validates before checking the key
or attempting MongoDB. Invalid input raises non-retriable
`Invalid purchase record`. The worker clears assignment readiness on
crash or stop. The commit call follows persistence and advances to the
record offset plus one only after the required outcome.

Each case used a distinct topic `financial.events.v1.<suffix>`, group
`p2-financial-consumer-<suffix>`, and database `p2_analytics_<suffix>`.
Inputs were the `academy_001` version 1 payment purchase fixture,
`eventId: evt_campaign_<length>`, `purchaseId: purchase_001`,
10,000 USD minor units, `2026-12-01T15:00:00.000Z` and campaign ID
`A` repeated the indicated number of times. All fixtures began with
partition beginnings and ends [0, 0, 0], no committed offsets, and
HTTP readiness 200. KafkaJS reports missing targeted commits as `-1`.

| Length | Fixture suffix | HTTP admission | Consumer and MongoDB outcome | Partition 0 beginning / end / committed next |
| --- | --- | --- | --- | --- |
| 32 | `1b347cc2757a` | 202 | Readiness 200. One integration record, with the complete campaign ID and broker offset 0. | 0 / 1 / 1 |
| 33 | `ae3d064e2e74` | 400, unchanged broker positions | Direct Kafka record caused `Invalid purchase record` at offset 0. Readiness 503. Zero integration records. | 0 / 2 / none |
| 64 | `e70565ca9427` | 400, unchanged broker positions | Direct Kafka record caused `Invalid purchase record` at offset 0. Readiness 503. Zero integration records. | 0 / 2 / none |
| 65 | `e67558215c7c` | 400, unchanged broker positions | Same worker failure at offset 0 in the negative control outside both rules. Readiness 503. Zero integration records. | 0 / 2 / none |

In the rejected HTTP cases, readiness remained 200 and MongoDB remained
empty until the direct publish. The isolated producer sent the probe and a
valid 32-character `evt_following_<length>` with the same purchase key to
partition 0, with `acks: -1`. Kafka returned `errorCode: 0` and
`baseOffset: "0"`. The following purchase at offset 1 stayed unfinished.
Partitions 1 and 2 remained empty and uncommitted throughout. The
diagnostic suite reported 4/4 because it asserts the observed baseline
behavior. The 33- and 64-character cases fail the backward-compatibility
gate despite the absence of matching records in the original local scan.

The first diagnostic run exposed an ordering assumption in the test:
KafkaJS returned partition offsets in different orders. Its two failing
assertions were corrected by sorting reads by partition in the tests.
All final suites passed their assertions. The log also contains a Node
`TimeoutNegativeWarning` from the Kafka path. Successful outcomes were
observed with the warning present. The warning's source was outside the
investigation. Initial and final logs are retained under
`.runtime/day3/`. The final post-test scan covered 31 records across 15
nonempty partitions including both sets of Day 3 fixtures. It verified the
five original topic position sets and five original group commit sets
against the initial snapshot and checked that its own scan left
all positions unchanged.

### Corrective ticket proposal · owner approval required

| Option | Compatibility and scope |
| --- | --- |
| Admission-specific validation | Apply the 32-character rule at authenticated HTTP admission. Preserve the current alphabet, the other input checks and the existing rejection order. This enforces the current producer policy and allows the wire parser to reflect the established version 1 format. On its own, moving the check without restoring the historical parser would leave existing records blocked. |
| Historical version 1 compatibility | Allow 1–64 characters only in the version 1 wire contract while pairing it with the 32-character admission rule. Keep the identifier verbatim and preserve canonical payloads, keys, MongoDB durability and post-write commits. This is the smallest justified pairing for a producer policy change on the existing wire shape. |
| Explicit schema versioning | Preserve version 1 reads and introduce a version 2 wire contract if the shorter identifier must be a new wire invariant. This requires version dispatch, producer migration and mixed-version verification. The observed Day 3 issue calls for a compatibility correction within the existing wire shape. |

Proposed ticket scope is those two validation boundaries and focused tests
only. Verify that HTTP still accepts 32 and rejects 33, 64 and 65 with no
Kafka delta. Verify that isolated wire records of lengths 33 and 64 keep
their exact IDs, persist before commit, preserve readiness, and allow a
following valid purchase to advance. Verify 65 remains invalid, with
existing conflict and unfinished-position assertions intact. Keep the
default topic, retained records and positions outside the execution path.
The residual risk is a historical wire record within the old length range
that can halt a worker and strand later purchases. The local snapshot
places no bound on this risk in other environments.

### Evidence classifications and shutdown

C1, C2 and the local position/diagnostic portions of C3 and C7 have refreshed
VERIFIED evidence. C3 recovery remains PARTIAL. C4 and C6 remain DEFERRED,
with their existing narrow conflict and unfinished-position observations.
C5 remains DESIGNED. C8 remains PARTIAL. AC11 is VERIFIED locally.
AC5, AC7, AC10 and AC12 remain PARTIAL. AC1–AC4, AC6, AC8 and AC9 remain
DEFERRED. The synthetic cases are SIMULATED inputs with VERIFIED local
observations. CI execution, production scale, business impact, independent
practice and the other owner acceptance caveats remain open.

```bash
docker compose stop kafka mongodb
docker compose ps -a
docker compose ps -aq
docker volume ls --filter label=com.docker.compose.project=p2-revenue-learning-analytics
docker inspect --format '{{.Name}} {{.State.Status}} {{.State.ExitCode}} {{range .Mounts}}{{.Name}}:{{.Destination}} {{end}}' 7e2d52b6c7e993705787ed7930cf876083054b61e5632c87e2fd89592f98a1da 4fad4d8bd2cd96c8860ef2e4d1266c6f50fef14c0abcd0792c296e152e7b4174
```

Both original container IDs matched. Kafka returned to Exited (143) and
MongoDB to Exited (0). The same named P2 data volumes remained mounted
at `/var/lib/kafka/data` and `/data/db`, respectively. Isolated synthetic
fixtures remain available for evidence.

AI-assisted execution through the shutdown verification checkpoint was
**5m 19s**, 12:31:52–12:37:11 on December 2 in Panama. Learner time for this
execution was **0m**. The prior guided learner time remains unreported.
Independent learner validation and debugging remain for the learner.
The evidence and handoff review checkpoint at 12:38:34 brought this Day 3
recorded AI-assisted window to **6m 42s**, including execution.

## P2-T01-C01 historical compatibility correction

December 2, 2026 (America/Panama). The owner authorized the bounded
correction at accepted revision `7195fbb69eea244d031c6cf9ed9066fcf04dd902`.
`main` had the uncommitted Day 3 tests and documentation at intake.
The earlier Day 3 FAIL and its diagnostic remain historical evidence.
The corrective fixtures are synthetic. P2-T02 remains pending.

### Source and authorization

`src/events/purchase-event.ts` restores `@Matches(identifier)` for
`PurchasePayload.campaignId`. This uses the original ASCII identifier
alphabet and 1–64 length bounds for version 1. In
`src/events/events.controller.ts`, `EventsController.admit` rejects campaign
lengths over 32 with the existing HTTP 400 message after parsing and
before the tenant/source scope check. The guard still authenticates first.
The parser preserves the exact ID and performs the same canonicalization.
`FinancialPipeline.persistThenCommit` retains its existing key check,
immutable comparison, journaled majority write and offset commit after the
durable result. No schema version change was needed.

The two application changes address C1–C3 and C7 through AC10 and AC11.
The same live run retains the narrow conflict and unfinished-position
evidence for C4/C6 and AC5/AC7. C5 stays designed, and C8/AC12 records
the verification and its limits. Sources and test plan were recorded before
RED in `.runtime/day3/c01/change-scope.md`.

### Commands and RED evidence

The host used Darwin ARM64 with the project-local Node.js 24.23.0,
npm 11.21.3 and the verified pinned lockfile. Docker Engine 29.9.3 on
Linux ARM64 and Compose v5.7.0 used the same pinned Kafka 4.3.2 and
MongoDB 7.0.48 containers. Listeners were `127.0.0.1:19092` and
`127.0.0.1:27018`. Test applications bound ephemeral loopback ports.

```bash
git status --short --branch
git rev-parse HEAD
docker compose ps -a
docker compose ps -aq
docker volume ls --filter label=com.docker.compose.project=p2-revenue-learning-analytics
docker compose config --quiet
docker version --format '{{.Server.Version}} {{.Server.Arch}}'
docker compose version
docker compose start kafka mongodb
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
export npm_config_cache="$PWD/.runtime/npm-cache"
node --version
npm --version
shasum -a 256 -c .runtime/lockfile.sha256
node .runtime/day3/retained-scan.cjs .runtime/day3/retained-before.log > .runtime/day3/c01/kafka-before.log 2>&1
node .runtime/day3/c01/mongo-snapshot.cjs > .runtime/day3/c01/mongo-before.json
git diff --exit-code HEAD -- src
npm run test:unit > .runtime/day3/c01/unit-red.log 2>&1
node --test dist/test/day3/campaign-correction.test.js > .runtime/day3/c01/live-red.log 2>&1
npm run build
node --test --test-name-pattern='length (33|64)$' dist/test/day3/campaign-correction.test.js > .runtime/day3/c01/distinct-purchase-red.log 2>&1
git diff --exit-code HEAD -- src
```

RED ran before application edits. Unit exited 1 with 22 passed and two
failures at 33 and 64. The initial live suite exited 1 with four passed
and two failed at the same lengths. The follow-up RED run confirmed both
failures with a distinct following purchase routed to the same partition.
The worker rejected each historical record at partition 0 offset 1 with
`Invalid purchase record`. Readiness was 503, only the seed record was
stored, and the group stayed at committed next position 1 while Kafka end
was 3. HTTP still rejected both lengths with zero broker delta.
The original Day 3 compatibility probe and logs remain preserved. That
probe intentionally asserts the earlier worker rejection, and C01 uses
`test/day3/campaign-correction.test.ts` for current compatibility.

### GREEN commands

```bash
set -o pipefail
(npm run typecheck && npm run test:unit && npm run test:integration && npm run test:e2e) 2>&1 | tee .runtime/day3/c01/regression-green.log
node --test dist/test/day3/campaign-correction.test.js > .runtime/day3/c01/compatibility-green.log 2>&1
node .runtime/day3/retained-scan.cjs .runtime/day3/c01/kafka-before.log > .runtime/day3/c01/kafka-after.log 2>&1
node .runtime/day3/c01/mongo-snapshot.cjs .runtime/day3/c01/mongo-before.json > .runtime/day3/c01/mongo-after.json
cmp .runtime/day3/c01/mongo-before.json .runtime/day3/c01/mongo-after.json
shasum -a 256 -c .runtime/day3/c01/preserved.sha256
git diff --check
```

### Gate 1 · PASS after C01

Type check exited 0, unit passed 24/24, live integration passed 2/2 and
end-to-end passed 1/1. Kafka broker 1 led all three partitions with one
in-sync replica each. MongoDB 7.0.48 reported a writable `rs0` primary.
The transaction probe in `p2_analytics_01fc8e065edb` showed two committed
documents and zero aborted documents visible.

On `financial.events.v1.f35238664314`, missing credentials, cross-tenant
admission, invalid amount and length 33 returned 401, 403, 400 and 400.
All three partition positions were unchanged after these submissions.
The length 32 fixture returned 202 after the configured Kafka
acknowledgment, wrote 10,000 USD minor units in
`p2_analytics_f35238664314.purchase_integration_records` at partition 0
offset 0, and advanced `p2-financial-consumer-f35238664314` to 1. The
durable event log preceded the commit log. The client remains configured
with `{ w: 'majority', journal: true }`. The conflicting event at
offset 1 stopped the worker, held the commit at 1, and left the original
document intact while the broker end reached 3.

### Gate 2 · PASS after C01

The compatibility suite exited 0 with 6/6 passed. Each case used topic
`financial.events.v1.<suffix>`, group `p2-financial-consumer-<suffix>`,
and database `p2_analytics_<suffix>`. The probe IDs were generated as
`'aB_9-'.repeat(13).slice(0, length)`. The purchase fixture used
`academy_001`, `payments`, version 1, `purchase_001`, 10,000 USD minor
units and `2026-12-01T15:00:00.000Z`. Event IDs were `evt_http_<length>`,
`evt_historical_<length>` and `evt_following_<length>`. The following
event used distinct purchase `purchase_002` and the production purchase
key partitioner routed it to the same partition.

| Campaign length | Fixture suffix | HTTP | Historical worker outcome | Partition 0 beginning / end / committed next | MongoDB records |
| --- | --- | --- | --- | --- | --- |
| 0 | `de9db7d1171f` | 400 | Stopped at offset 1, readiness 503 | 0 / 3 / 1 | 1, seed only |
| 1 | `176fd90e2276` | 202 | Historical and following purchases processed, readiness 200 | 0 / 3 / 3 | 3 |
| 32 | `812741fa53dc` | 202 | Historical and following purchases processed, readiness 200 | 0 / 3 / 3 | 3 |
| 33 | `75f8865ac7cb` | 400 | Historical and following purchases processed, readiness 200 | 0 / 3 / 3 | 3 |
| 64 | `376cf9b5cdde` | 400 | Historical and following purchases processed, readiness 200 | 0 / 3 / 3 | 3 |
| 65 | `74cfb9136541` | 400 | Stopped at offset 1, readiness 503 | 0 / 3 / 1 | 1, seed only |

Each fixture started ready with empty partitions and missing group
commits. HTTP 400 left every broker and group position unchanged,
readiness at 200, and MongoDB empty. When needed, a valid seed with
`evt_seed_<length>` and `campaign_A` was then admitted at offset 0.
The fresh producer sent the historical and following records as one
same-partition batch with `acks: -1`. Kafka returned base offset 1 and
error code 0. For successful consumption the test compared each complete
canonical event and integration document, including the exact ID, and
asserted one durable log followed by one commit log per record. For
lengths 0 and 65 MongoDB held the seed only and the following record at
offset 2 remained unfinished. Partitions 1 and 2 held no records or commits.

### Retained comparison, shutdown and scope

The pre-C01 read-only Kafka snapshot covered 31 records, 15 topics, 45
partitions and 15 relevant groups. The four 33–64 character records present
at C01 intake were synthetic leftovers from the original Day 3 diagnostics.
They were at partition 0 offset 0 with no commits in groups whose suffixes
were `2a4bee0db0da`, `ae3d064e2e74`, `ddcaed07e714` and
`e70565ca9427`. The default group had partition 0 beginning 0, end 1,
commit 1, and two empty partitions. The final read-only scan covered 76
records across 30 topics, including new RED and GREEN fixtures. It matched
all original topic and group positions. No existing processing group
membership was used for either scan.

The MongoDB observer read all regular collections in the original P2
databases. It sorted documents by `_id`, limited each collection to
1,000 documents and compared document counts and SHA-256 hashes of
canonical Extended JSON. All 19 documents across 19 collections in
14 databases matched, including the default integration record.
`cmp` exited 0. Both JSON snapshots had SHA-256
`ba9b4fe37d52770ea495619cc48838adfd9a247572f564408284001c4d66d4b5`.
The snapshots establish equality of the original local records observed
before and after. The new validation behavior was exercised only in
isolated fixtures. Malformed wire records can still stop processing by
design. Production, other environments, expired retention and recovery
after process interruption were outside the run. The known Kafka-path
`TimeoutNegativeWarning` appeared in successful local runs.

```bash
docker compose stop kafka mongodb
docker compose ps -a
docker compose ps -aq
docker volume ls --filter label=com.docker.compose.project=p2-revenue-learning-analytics
docker inspect --format '{{.Name}} {{.State.Status}} {{.State.ExitCode}} {{range .Mounts}}{{.Name}}:{{.Destination}} {{end}}' 7e2d52b6c7e993705787ed7930cf876083054b61e5632c87e2fd89592f98a1da 4fad4d8bd2cd96c8860ef2e4d1266c6f50fef14c0abcd0792c296e152e7b4174
```

The same Kafka and MongoDB containers returned to Exited (143) and
Exited (0) with the original volume mounts. New synthetic fixtures were
retained for local evidence. The default application consumer stayed
stopped. Hash verification preserved both earlier Day 3 test files,
the pipeline and the primary architecture SVG. The architecture
directory, dependencies, Compose configuration, and tracker matched HEAD.

C1, C2, and the local C3/C7 portions retain VERIFIED evidence. C3 recovery
remains PARTIAL. C4 and C6 remain DEFERRED, C5 remains DESIGNED and C8
remains PARTIAL. AC11 retains VERIFIED local evidence. AC5, AC7, AC10 and
AC12 remain PARTIAL. AC1–AC4, AC6, AC8 and AC9 remain DEFERRED. The
original 600-minute budget and owner acceptance caveats remain in force.
The next action is owner review. P2-T02 remains pending.

AI-assisted execution through verified infrastructure restoration was
**4m 45s**, 12:40:53–12:45:38 on December 2 in Panama. Learner time was
**0m** for this correction. The independent exercise is in the handoff
and awaits the learner.
The evidence and handoff checkpoint at 12:46:32 brought the recorded
C01 AI-assisted window to **5m 39s**, including execution.

## P2-T01-C01 owner acceptance

On December 2, 2026 in America/Panama the owner recorded **ACCEPT** for
the bounded correction at baseline `7195fbb69eea244d031c6cf9ed9066fcf04dd902`
plus the verified, uncommitted Day 3 and C01 changes. The acceptance message
is the source of authority. Gate 1 and Gate 2 are both satisfied. The initial
Day 3 failure and C01 RED remain evidence of the previous code.

The owner accepted the 1–32-character permitted alphabet rule at new HTTP
admission and the original 1–64-character version 1 Kafka contract, with
historical IDs preserved verbatim. The accepted run recorded a passing type
check, 24 unit tests, two live integration tests, one end-to-end test and
six compatibility cases. All 19 original MongoDB documents and original
Kafka positions matched. The same containers and volumes returned to the
original stopped state. The corrective diff was reviewed with the learner.
This acceptance checkpoint records prior operations and the owner's decision.

### Guided conceptual review · C8 / AC12

The owner reported a 100% CHEAT MODE guided source review for a valid
34-character campaign ID under version 1. The initial event was a $100
purchase and the related $120 record used the same immutable event identity.
The exact scratch scenario was unexecuted. The table records predictions
explained through application source.

| Source and responsibility | First-person TryClaim and predicted outcome |
| --- | --- |
| A / OWN · `EventsController.admit` | I reject the new HTTP submission with **400** because the campaign ID exceeds the current HTTP length limit. |
| A / OWN · `parsePurchaseEvent` and `FinancialPipeline.persistThenCommit` | I can process the 34-character ID from the historical record. The first Kafka record leaves **one** MongoDB integration record with **$100**. The conflicting **$120** record fails the immutable comparison and leaves the original amount intact. |
| B / HANDOFF/VERIFY · Kafka and `GET /health/ready` | I expect a broker end of **2**, a committed next offset of **1**, and readiness **503** after the predicted consumer failure. |
| C / UNDERSTAND · AC12 practice classification | I can explain the path from source. This was guided conceptual review. Independent coding and debugging proficiency remain unassessed. |

Learner elapsed time was unreported. These predictions supplement C8/AC12
guided practice evidence. They do not add live verification.

### Documentation and tracker verification

The tracker records P2-T01 as `accepted_with_caveats` and its nested C01
as `accepted`. `active_task_id` is `null` and P2-T02 through P2-T04
are pending. The legacy preflight source expects active P2-T01 and uses
`status !== "pending"` to identify active work. The first assertion
would fail with the accepted tracker. The second would still return
P2-T01, treating the accepted foundation as active. A future authorized
change is proposed in the handoff. The current script and workflow were
left intact.

Project-local Node.js 24.23.0 validated both accepted statuses, all
three pending tickets, the null active ID and both legacy expressions
directly against the tracker. The closeout check used
`.runtime/node-v24.23.0/bin/node --input-type=module` with inline assertions,
`shasum -a 256 -c .runtime/day3/c01/acceptance/preserved.sha256`,
`git diff --check`, `git status --short --branch` and `git rev-parse HEAD`.
Source, tests, scripts, the workflow and architecture hashes matched
their pre-closeout state. The acceptance checkpoint was documentation
and tracker verification.

C1–C8 and AC1–AC12 retain the classifications in the earlier matrices
and C01 evidence. Open caveats include independent proficiency, remote
CI observation, full image security review and existing development
advisories, outstanding original architecture assets, later financial
and recovery behaviors, and unverified production readiness and
business impact. The owner acceptance applies to the correction's scope.

AI-assisted closeout effort was **1m 46s**, 12:57:05–12:58:51 on
December 2 in Panama, through the verification checkpoint. Cumulative
recorded AI-assisted effort is **35m 46s**, including the original T01
closeout, Day 3 entry-gate verification and C01 correction. The recorded
balance against the original 600-minute budget is **564m 14s**, excluding
unreported learner time.

## P2-T02 guided implementation and verification

December 2, 2026, America/Panama. Published and local Git HEAD were
`7195fbb69eea244d031c6cf9ed9066fcf04dd902`. The local working tree
included the owner-accepted P2-T01-C01 correction and its prior verification
evidence. The owner authorized the bounded preflight change, sole activation
of P2-T02 and locally verified purchase-only work. Environment was Darwin
ARM64, project-local Node.js 24.23.0, npm 11.21.3, Docker Engine 29.9.3,
Compose v5.7.0, Kafka 4.3.2 and MongoDB 7.0.48 on Docker Linux ARM64.
KafkaJS 2.2.4 and MongoDB driver 7.9.1 came from the existing lockfile.

### Source and commands

| Source | Change |
| --- | --- |
| `scripts/preflight.sh`, `feature_list.json`, `AGENTS.md` | Top-level active set validation and P2-T02 activation. WIP remains one. |
| `src/ledger/purchase-ledger.ts`, `src/messaging/financial-pipeline.ts` | Separate immutable event receipts and purchase effects, atomic persistence, conflict diagnosis and offset advancement after a durable outcome. |
| `src/auth/academy-credentials.ts`, producer and reporting guards, `src/config/settings.ts`, `.env.example`, `src/app.module.ts`, `src/reporting/purchase-report.controller.ts` | Share bearer matching, add explicit read credentials, scope the MongoDB snapshot and expose an exact decimal-string USD total. |
| `test/fixtures/isolated-settings.ts`, `test/e2e/admission.test.ts`, `test/e2e/purchase-report.test.ts`, `test/integration/purchase-ledger.test.ts`, `test/day3/campaign-correction.test.ts` | Add isolated read credentials and ledger probes. Give the historical C01 fixture a distinct purchase ID on the same partition so compatibility assertions isolate schema validity from immutable financial conflicts. Keep the C01 admission, readiness, position and receipt assertions and add effect assertions. The pre-correction probe and earlier evidence remain available. |

```bash
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
bash -n scripts/preflight.sh
npm run preflight
docker compose start kafka mongodb
node .runtime/day3/retained-scan.cjs > .runtime/day3/t02/kafka-before.log
node .runtime/day3/c01/mongo-snapshot.cjs > .runtime/day3/t02/mongo-before.json
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:e2e
node --test dist/test/day3/campaign-correction.test.js
node .runtime/day3/retained-scan.cjs .runtime/day3/t02/kafka-before.log > .runtime/day3/t02/kafka-after.log
node .runtime/day3/c01/mongo-snapshot.cjs .runtime/day3/t02/mongo-before.json > .runtime/day3/t02/mongo-after.json
bash scripts/infra.sh stop
docker compose ps -a
docker volume inspect --format '{{.Name}}' p2-revenue-learning-analytics_kafka-data p2-revenue-learning-analytics_mongodb-data
shasum -a 256 -c .runtime/lockfile.sha256
git diff --exit-code HEAD -- docs/architecture compose.yaml package-lock.json
git diff --check
```

A temporary fixture harness invoked the corrected preflight against nine
tracker variants, stubbing Docker only for that isolated matrix. Both
allowed states passed, including an accepted parent with a nested accepted
correction. Multiple active tickets, idle with a stale or missing pointer,
active with a null or wrong pointer, active without an ID, and a different
WIP limit failed by assertion. Full preflight passed with real dependencies
both before and after activation. The live checks required local Docker and
loopback permission because the managed execution sandbox rejected the
initial read-only socket connection.

### Observed acceptance

| Capability / criterion | Actual observation |
| --- | --- |
| C4/C5 / AC1 | On synthetic fixture suffix `302b1a8fa0a3`, one $100 purchase committed through next position 1 and produced one effect. The authenticated report returned `"10000"` USD minor units. |
| C4 / AC2 | Identical redelivery and a new event ID at an equivalent normalized timestamp advanced the commit to 3 with two receipts and one effect. On database `p2_analytics_a680d6f8e4a4`, three concurrent calls from separate clients produced two receipts, one effect and total `"10000"`. |
| C3/C4/C7 / AC5 | Event identity conflict on suffix `79640be7224b` held partition 0 at next position 1 while broker end was 3. Purchase identity conflict on suffix `302b1a8fa0a3` held partition 0 at next position 5 while end was 7. The original receipts and effects matched after each stop. A following record stayed unfinished in both cases. |
| C1/C5 / AC10 | Missing read credentials and the producer credential received 401, mismatched tenant or source assertions received 403, and the reporting credential could not publish. Both academies could use the same event/purchase IDs. Their final scoped totals were `"9007199254750991"` and `"20000"`. A repeated read produced the same exact total, including after the conflict. |
| C2/C3/C7 / AC11 | Real Kafka/MongoDB integration passed. MongoDB acknowledged the transactional receipt insert and then rejected the effect via validator error 121 on `p2_analytics_5d178146891f`. Both collections were empty after rollback. The historical fixture on `p2_analytics_0fc6e3cb646b` retained one unchanged receipt with zero effects for both old and fresh delivery IDs. |
| C1/C2/C3/C4/C7 / C01 regression | Six live boundaries passed at 0, 1, 32, 33, 64 and 65. HTTP accepted 1 and 32. The worker accepted valid historical records through 64, preserved the original campaign value, and held offsets at invalid lengths 0 and 65. |
| C8 / AC12 | Type check and build passed. Unit 24/24, live integration 5/5, end-to-end 2/2 and C01 live 6/6 passed. Lockfile checksum, tracked architecture byte comparison and diff check passed. The independent assignment and failure defense are handed off. Learner execution and remote CI status remain open. |

The read-only comparison preserved positions for all 30 original Kafka
topics and offsets for all 30 original groups. MongoDB document counts
and BSON-derived hashes matched for the original 30 databases, 36
collections and 48 documents. The existing Compose containers were
started in place and returned to exited states 143 and 0, respectively.
Both original named volumes were inspected after shutdown. The run left
new synthetic fixtures available for evidence. Raw logs and snapshots
are in ignored `.runtime/day3/t02/`.

### Limits and remaining evidence

AC1, AC2 and AC10 are verified for the local confirmed-purchase slice.
AC5 covers purchase and event conflicts in this slice. Refund identity,
quarantine and operator recovery retain the earlier limitations. AC3,
AC4, AC6, AC8 and AC9 remain deferred. AC7 retains its partial status.
The implementation delegates transient and unknown-commit retries to the
pinned MongoDB driver. Actual ambiguity after sending a commit, restart
redelivery and operational replay remain unexercised. AC11 is local,
and AC12 remains partial pending independent practice and observed CI.
The local report scans scoped purchase effects in a MongoDB snapshot.
Production capacity, real campaign results, and the completeness of
historical financial coverage remain unverified. Historical migration
requires a separate owner decision. Existing architecture caveats remain
recorded above.

P2-T02 remains in progress at independent learner handoff. Owner acceptance
is open. P2-T03 stays pending. See the [30-minute coding assignment](HANDOFF.md#independent-coding-handoff-30-minutes).

AI-assisted time measured from the preflight edit through the evidence
checkpoint was 9m 38s (13:03:42–13:13:20 Panama time).
Initial inspection preceded that timer. The original 600-minute project
budget and 150-minute Day 3 allocation are preserved. No learner time
was reported for this checkpoint.

## P2-T02 confirmed purchase count exercise

December 2, 2026, America/Panama. The owner authorized this bounded report
change as guided AI-assisted coding in 100% CHEAT MODE. Git HEAD was
`7195fbb69eea244d031c6cf9ed9066fcf04dd902` with the prior local P2-T02
implementation and accepted C01 changes present. P2-T02 remains the sole
active ticket.

| Source and responsibility | First-person TryClaim in 100% CHEAT MODE |
| --- | --- |
| A / OWN · C4/C5, AC1/AC2/AC5 · `test/e2e/purchase-report.test.ts` | I first specify how many distinct purchases finance sees in every existing report fixture. I check the report immediately after identical redelivery, then after the fresh event ID and conflict. |
| A / OWN · C1/C5, AC10 · ledger, pipeline and report controller | I count each durable purchase effect once while I add its revenue in the credential-scoped MongoDB snapshot. Both values travel as decimal strings. I preserve the credential checks, MongoDB scope filter, projection and cursor cleanup. |
| B / COLLABORATE · C2/C3/C7, AC5/AC11 · live integration and end-to-end suites | I verify the count alongside the receipt, effect and position assertions. I compare stored data and Kafka positions before and after the isolated runs and restore the prior service state. |
| C / UNDERSTAND · C6, AC7–AC9 · existing coverage and recovery notes | I can explain why receipts, historical events and deferred recovery behavior do not enter the report calculation. Their classifications remain in the existing evidence. |
| B / HANDOFF/VERIFY · C8, AC12 · `docs/RUNBOOK.md`, `PROGRESS.md`, `docs/HANDOFF.md` | I document the response contract and actual RED and GREEN results. I leave the separate debugging and failure defense to the learner. |

### RED and source changes

The focused test required the amount/count pair at every existing report
check and added a report check immediately after identical redelivery.
The build passed. All 11 application source checksums matched the
pre-exercise snapshot. The focused test exited 1 with 0 passed and 1
failed. Academy A's empty HTTP 200 response had `amountMinor: "0"` and
omitted the expected `confirmedPurchaseCount: "0"`. The test retained the
existing authorization, receipt, effect, conflict and offset checks.

| Source | Change |
| --- | --- |
| `test/e2e/purchase-report.test.ts` | Require an explicit count in each expected response and verify both academies after the conflict. Add a report assertion after identical redelivery. Log the final amount/count pairs. |
| `src/ledger/purchase-ledger.ts` | Return `ConfirmedPurchaseTotals`. Increment a BigInt once per effect in the existing revenue loop and serialize both accumulators as decimal strings. The same query, scope filter, projection, snapshot concern and cursor cleanup serve both values. |
| `src/messaging/financial-pipeline.ts`, `src/reporting/purchase-report.controller.ts` | Propagate the two totals and return both from the existing authorized endpoint. |
| `test/integration/purchase-ledger.test.ts` | Update the two direct callers to assert both fields for concurrent duplicates and the historical receipt without an effect. |
| `docs/RUNBOOK.md`, `PROGRESS.md`, `docs/HANDOFF.md` | Record the response and guided checkpoint, then hand off the independent debugging and failure defense. |

Environment was Darwin ARM64 with project-local Node.js 24.23.0,
npm 11.21.3, Docker Engine 29.9.3 and Compose v5.7.0. The existing
Kafka 4.3.2 and MongoDB 7.0.48 replica-set containers supplied the live
dependencies. The first read-only Kafka snapshot attempt reached the
broker while it was starting and got a closed connection. The retry
completed before RED. Verification used unique synthetic fixtures.

```bash
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
npm run preflight
docker compose start kafka mongodb
node .runtime/day3/retained-scan.cjs > .runtime/day3/t02-count/kafka-before.log
node .runtime/day3/c01/mongo-snapshot.cjs > .runtime/day3/t02-count/mongo-before.json
shasum -a 256 -c .runtime/day3/t02-count/src-before.sha256
npm run build
node --test dist/test/e2e/purchase-report.test.js
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:e2e
node --test dist/test/day3/campaign-correction.test.js
```

### GREEN and exercise limits

Type checking and build passed. Unit 24/24, live integration 5/5,
end-to-end 2/2 and live C01 6/6 passed. The isolated report fixture used
topic `financial.events.v1.a05f27df7e94`, group
`p2-financial-consumer-a05f27df7e94` and database
`p2_analytics_a05f27df7e94`.

| Report checkpoint | Amount in USD minor units and distinct count |
| --- | --- |
| Academy A empty | `"0"` and `"0"` |
| Academy A's first purchase | `"10000"` and `"1"` |
| Academy B empty while A has a purchase | `"0"` and `"0"` |
| Academy A after identical redelivery | `"10000"` and `"1"` |
| Academy A after a fresh event ID for the same purchase | `"10000"` and `"1"` |
| Academy A after its second distinct purchase | `"9007199254750991"` and `"2"` |
| Academy B after its first purchase | `"20000"` and `"1"` |
| Both academies after the rejected purchase conflict | Both pairs matched their pre-conflict values. Group next position held at 5 while broker end reached 7. |

The report retained HTTP 401 for missing or producer-only read credentials
and 403 for a scope mismatch. The isolated concurrency test still had two
receipts and one effect. The legacy-only receipt fixture returned zero
revenue and zero count. C1–C8 and AC1–AC12 retain the existing project
classifications. Historical coverage still requires an owner migration
decision, and live ambiguous-commit and restart redelivery evidence
remain open.

```bash
node .runtime/day3/retained-scan.cjs .runtime/day3/t02-count/kafka-before.log > .runtime/day3/t02-count/kafka-after.log
node .runtime/day3/c01/mongo-snapshot.cjs .runtime/day3/t02-count/mongo-before.json > .runtime/day3/t02-count/mongo-after.json
bash scripts/infra.sh stop
docker compose ps -a
docker volume inspect --format '{{.Name}}' p2-revenue-learning-analytics_kafka-data p2-revenue-learning-analytics_mongodb-data
shasum -a 256 -c .runtime/lockfile.sha256
git diff --exit-code HEAD -- docs/architecture compose.yaml package-lock.json
git diff --check
```

Positions for the original 38 Kafka topics and 38 consumer groups matched.
MongoDB document counts and fingerprints matched across the original 42
databases, 60 collections and 91 documents. The existing Compose containers
returned to their prior stopped states with Kafka exit 143 and MongoDB exit
0. Both named volumes were inspected after restoration. The synthetic
fixtures and logs remain available locally in ignored `.runtime/day3/t02-count/`.
The approved architecture files, Compose configuration and lockfile
matched Git HEAD. No verification blocker remains.

AI-assisted elapsed time from initial inspection through verification and
infrastructure restoration was 3m 25s (13:27:33–13:30:58
Panama time). Learner elapsed time was unreported. The original 600-minute
budget and 150-minute Day 3 allocation remain in force. This was guided
coding in 100% CHEAT MODE. Independent coding proficiency remains
unassessed. The next learner work is the [separate debugging exercise and catastrophic failure defense](HANDOFF.md#separate-independent-debugging-exercise).
P2-T02 remains in progress with owner acceptance open.

## P2-T02 owner acceptance and Day 3 closeout

On December 2, 2026 in Panama, the owner recorded **ACCEPT WITH CAVEATS**
for the bounded P2-T02 purchase ledger and deterministic reporting.
Both Day 3 entry gates remain satisfied. P2-T01-C01 remains accepted and
P2-T01 retains acceptance with caveats. The tracker is idle with a null
pointer and a work-in-progress limit of one. P2-T03 and P2-T04 remain pending.

One confirmed purchase produces one durable effect. Identical redelivery
and a fresh event ID for an equivalent purchase preserve both revenue and
count. Concurrent writes preserve purchase uniqueness. Event and purchase
identity conflicts preserve the original effect and hold the unfinished
Kafka position. MongoDB rejection of an effect write rolls back the
transactional receipt. Authorized reports return exact decimal-string
`amountMinor` and `confirmedPurchaseCount` from the same tenant/source
snapshot. Historical receipts are outside this ledger's coverage.

### Learner diagnostic and retained verification

The learner supplied this diagnostic from
`.runtime/day3/t02-count/e2e.log`. A read-only comparison matched every
field against the retained output.

```json
{
  "topic": "financial.events.v1.a05f27df7e94",
  "group": "p2-financial-consumer-a05f27df7e94",
  "database": "p2_analytics_a05f27df7e94",
  "initialMinor": "10000",
  "duplicatesCommittedThrough": "3",
  "exactMinor": "9007199254750991",
  "academyCount": "2",
  "otherAcademyMinor": "20000",
  "otherAcademyCount": "1",
  "purchaseConflictHeld": "5",
  "end": "7"
}
```

Partition 0 records at offsets 0, 1 and 2 were the initial purchase,
identical redelivery and fresh event ID. The worker logged next positions
1, 2 and 3. The reports retained one financial effect for that purchase.
The next two distinct scoped effects were processed through next position
5. The worker diagnosed an immutable purchase conflict at offset 5.
The retained broker snapshot corroborates committed next position 5 and
broker end 7, leaving the conflicting record at offset 5 and the following
record at offset 6 unfinished. The two academy responses stayed stable
across the conflict, as asserted by the retained end-to-end test.

Retained results show a passing type check and build, unit 24/24, live
integration 5/5, end-to-end 2/2 and C01 compatibility 6/6. The before and
after Kafka records of position and commit comparisons still match for the
38 original topics and 38 original groups. The original MongoDB snapshots
are byte-identical and cover 42 databases, 60 collections and 91 documents.
The shutdown record and current read-only Docker inspection show stopped
Kafka and MongoDB containers with exit codes 143 and 0 and both named
volumes present.

| Learner activity | Classification |
| --- | --- |
| Financial ledger source review | Guided conceptual learning. |
| Purchase count implementation | Guided AI-assisted RED/GREEN coding in 100% CHEAT MODE. |
| Diagnostic exercise | Guided hands-on read-only diagnosis. |
| Catastrophic failure defense | Guided conceptual review of ambiguous MongoDB transaction commit outcomes. Live ambiguous-commit injection, restart recovery and operational replay remain unexercised. |
| Independent coding and debugging proficiency | Unassessed. |
| Learner elapsed time | Unreported. |

### Project acceptance at closeout

| Capability | Criterion | Classification |
| --- | --- | --- |
| C4/C5 | AC1 · confirmed purchase | Verified locally for confirmed purchases. |
| C4 | AC2 · duplicate purchase | Verified locally for confirmed purchases. |
| C4/C5 | AC3 · $30 refund leaves $70 | Deferred. |
| C4 | AC4 · duplicate refund | Deferred. |
| C3/C4/C7 | AC5 · conflicting identities | Partial project-wide. Event and purchase conflicts were verified locally. Refund identity and durable quarantine remain open. |
| C4 | AC6 · cumulative refund cap | Deferred. |
| C3/C6/C7 | AC7 · interrupted processing | Partial. Held positions were observed. Ambiguous-commit recovery and restart redelivery remain untested. |
| C6/C8 | AC8 · authorized replay | Deferred. |
| C6/C7 | AC9 · delayed refunds | Deferred. |
| C1/C5 | AC10 · cross-tenant access | Verified locally for purchase admission and reporting. |
| C2/C3/C7 | AC11 · real integration | Verified locally with Kafka and the MongoDB replica set. |
| C8 | AC12 · evidence and audit | Partial. Local regression, documentation and guided practice are recorded. Remote CI and independent proficiency remain open. |

Historical ledger coverage and the migration decision remain open.
Refund execution, cumulative limits, delayed events, restart redelivery
and operational replay remain outstanding. Production capacity, business
impact and production security remain unverified. Existing security
caveats cover the trusted local network, plaintext broker transport,
MongoDB local configuration and incomplete image security review.
The annual allocation improvement and daily campaign volume are targets.
Both original AWS views and the approved delivery/recovery and financial
processing diagrams remain missing. [Architecture record](architecture/architecture.md)

### Bounded closeout verification

Closeout changed only the tracker, project instructions, progress, README,
evidence, handoff and runbook. A local Python assertion compared all
learner-supplied diagnostic fields against the retained JSON, checked
worker next positions and the retained Kafka partition details, compared
baseline Kafka positions and MongoDB snapshot bytes, and checked retained
test summaries. The closeout environment was Darwin ARM64, Node.js
24.23.0, npm 11.21.3, Docker Engine 29.9.3 and Compose v5.7.0.
The following checks were read-only and service containers stayed stopped.

```bash
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
bash -n scripts/preflight.sh
npm run preflight
docker compose ps -a
docker volume inspect --format '{{.Name}}' p2-revenue-learning-analytics_kafka-data p2-revenue-learning-analytics_mongodb-data
shasum -a 256 -c .runtime/lockfile.sha256
git rev-parse HEAD refs/remotes/origin/main
git diff --exit-code HEAD -- docs/architecture compose.yaml package-lock.json
git diff --check
git check-ignore --no-index .env .runtime/day3/t02-count/e2e.log node_modules/ dist/ coverage/
```

The approved published baseline and local HEAD remain
`7195fbb69eea244d031c6cf9ed9066fcf04dd902`. The closeout is local and
ready for owner review of the GitHub publication candidate. See the
[Day 4 and publication checkpoint](HANDOFF.md#proposed-day-4-entry-checkpoint).

Preflight passed on the reconciled tracker. Additional local assertions
verified the four ticket statuses, nested C01 acceptance, idle pointer,
new documentation link targets and Git ignore rules for local artifacts.
A before/after SHA-256 inventory matched all 62 protected files, including
application source, tests, infrastructure configuration, approved
architecture and retained evidence in scope.

AI-assisted closeout effort through the verification checkpoint was
2m 52s (13:35:20–13:38:13 Panama time).
The owner-supplied prior cumulative effort was 48m 49s. The recorded
cumulative total is 51m 41s, leaving 548m 19s of the
original 600-minute implementation budget. The original Day 3 allocation
was 150 minutes. These figures exclude unreported learner time.

## Day 3 publication verification

**C8 / AC12.** The owner authorized verification, one commit and a
fast-forward push to `main` for the accepted C01 and T02 changes and their
tests and engineering documentation. `git ls-remote` confirmed the
expected GitHub parent `7195fbb69eea244d031c6cf9ed9066fcf04dd902`.
The configured verification workflow requires manual dispatch. The
approved architecture files, Compose configuration, lockfile and workflow
matched the parent. The tracker remained idle with P2-T03 pending.

On Darwin ARM64 with the pinned Node.js 24.23.0 and npm 11.21.3,
`npm run preflight`, `npm run typecheck` and `npm run test:unit` passed.
The unit command built the application and passed 24 cases. The retained
Day 3 evidence covers 37 passing cases in total. The RED source manifest
differed in exactly the three documented application files for the
purchase-count change. The retained RED failure and GREEN results match
the count assertions and the authorized snapshot implementation. Live
suites were not rerun for publication. Remote CI remains unobserved.

AI-assisted review through this evidence checkpoint took 2m 54s
(13:42:45–13:45:39 Panama time on December 2, 2026). This publication
checkpoint is tracked separately from the prior cumulative 51m 41s.
The original 600-minute implementation budget is preserved.

## P2-T03 Day 4 authorization and change boundaries

The owner authorized Day 4 on December 2, 2026. Clean local main and
origin/main pointed to `41a0b460f7fdd202dc2c1e14f70bbebbc5673ce7`.
The tracker was idle and pinned-runtime preflight passed with Docker Engine
29.9.3 and Compose v5.7.0 on Darwin ARM64. Both services were initially stopped.

| Scope and customer responsibility | Affected source, invariants and verification |
| --- | --- |
| Phase 1 · C2/C3/C4/C5/C6/C7, AC7/AC11 · Preserve a confirmed purchase through an interrupted worker. | Tracker, pipeline and isolated parent/child e2e fixture. Inject an optional barrier only in the test child after majority persistence. Kill the child, independently compare MongoDB documents and Kafka positions, restart the same group, and verify original provenance and the authorized report. Refund implementation depends on this result. |
| Phases 2–4 · C1/C2/C3/C4/C5/C6/C7, AC1–AC6/AC9–AC11 · Admit, settle and report scoped refunds. | Event parsing, admission, ledger, pipeline and report controller plus focused fixtures. Preserve purchase canonical forms and historic receipt holds, share event identity across types, and transact case disposition, receipts and refund effects with the atomic cumulative cap. Bound persistent reconciliation, preserve original provenance and verify the exact scoped snapshot and authorization. |
| Phases 5–6 · C8, AC12 · Preserve existing evidence and hand off independent practice. | Run pinned local regression and compare original data, positions, assets and infrastructure. Update tracker, architecture prose, progress, evidence and handoff. Owner acceptance, publication, remote CI, administrative replay, migration and production work remain outside authorization. |

The Day 4 allocation is 150m, including the recorded 1m 15s discovery.
The implementation balance at activation is 547m 04s of 600m.
Publication effort is tracked separately.

### Phase 1 · AC7 natural redelivery passed

Pinned `npm run build` and
`node --test dist/test/e2e/natural-redelivery.test.js` passed before refund
source changed. Isolated fixture suffix `358cda8e9e79` used one Kafka partition,
one dedicated group and database, and distinct generated academy credentials.
The $1 seed committed next 1 at broker end 1. After the $100 target's majority
persistence at offset 1, next stayed 1 and end reached 2. The parent observed
the child exit by SIGKILL and re-read identical documents and positions before
starting a replacement. A different member in the same group consumed offset
1 with no publication or offset alteration. Final next and end were both 2.
Both complete receipts and purchase effects matched, including provenance.
The authorized report returned amountMinor "10100" and confirmedPurchaseCount "2".

Two preliminary runs timed out waiting for replacement startup. The fixture
deadline was corrected to accommodate the broker's normal membership timeout.
The passing run took 38.7s, with the replacement group join taking 29.4s.
This simulates interruption with a known durable transaction result. An
ambiguous MongoDB commit remains deferred.

### Phase 2 · Refund contract and cap verification

The version 1 refund body requires refundId, purchaseId, currency USD and
positive safe-integer amountMinor. Purchase canonical field order and the C01
admission/consumer boundaries remain in the regression scope. Refund and
purchase deliveries share the scoped receipt namespace.
Pinned `npm run test:unit` passed 40 cases. Focused live verification used
`node --test dist/test/integration/refund-ledger.test.js dist/test/integration/purchase-ledger.test.js`
and passed 5 cases. In `p2_analytics_1856e298e488`, independent clients
submitted two distinct $60 refunds for one $100 purchase. One case applied,
one recorded the cumulative limit, and an additional $40 reached the exact
cap. A further cent was rejected. Identical delivery and a fresh delivery
ID preserved the immutable effect and case. Refund identity and cross-type
event identity conflicts held. A synthetic receipt validation error aborted
the amount, case and refund effect writes in the same transaction.

### Publication timing reconciliation

The 2m 54s Day 3 entry measures 13:42:45–13:45:39 Panama time through the
evidence checkpoint. Local Git records the authorized commit at 13:47:07
and the local `origin/main` reflog records `update by push` at 13:47:17.
The elapsed interval from the documented start to that reflog entry is
4m 32s, which includes 1m 38s after the evidence checkpoint. The reflog
anchors elapsed wall time. The historical record establishes 2m 54s of
measured review effort and leaves active effort after the checkpoint
unquantified. The original publication figure and the separate implementation
budget remain intact.

### Phases 3–5 · Reconciliation, scoped net revenue and regression

In the full live regression, `p2_analytics_1cad9e115e6e` held Academy A's
$30 refund at original offset 0 and advanced the group only after the
case and receipt were durable. Identical and fresh-ID deliveries left one
pending case. A due pass could not use Academy B's same-ID purchase.
The pending case survived shutdown. After the replacement started and
Academy A's $100 purchase arrived, the case applied with its original age
and provenance. Academy A reported gross "10000", applied "3000" and net
"7000". Academy B reported net "10000". A historical receipt produced a
coverage gap and a matching refund produced a durable coverage-review
case. A larger scoped total preserved exact digits above the safe integer
range. Invalid authority or source assertions left group and broker
positions unchanged. The later refund conflict held committed next at 7
while broker end reached 8. Separate MongoDB clients also raced purchase
and refund arrival and then reconciled concurrently in
`p2_analytics_979e30d7c152`, preserving two effects and exactly 9,000
applied minor units.

On Darwin ARM64, Node.js 24.23.0 and npm 11.21.3 used the retained Kafka
4.3.2 and MongoDB 7.0.48 services. All commands below passed. The regression
log is retained locally at `.runtime/day4/regression.log`. The C01 suite
tested admission and historical consumption at lengths 0, 1, 32, 33, 64 and 65.

```bash
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
npm run preflight
npm run typecheck
npm run build
npm run test:unit
npm run test:integration
npm run test:e2e
node --test dist/test/day3/campaign-correction.test.js
```

Unit 40/40, live integration 8/8, end-to-end 4/4 and C01 6/6 passed.
Full regression reran AC7 on topic `financial.events.v1.83985578560e`
and the cap race in `p2_analytics_8d51ba9309de`.

### Retained-data comparison and infrastructure restoration

The existing read-only snapshots ran before any Day 4 live fixture.
The final comparison matched the low and high positions of all 47 original
financial topics and the committed offsets of all 40 original groups with
commits. Every original topic was present. MongoDB snapshots matched by
count and hash across 55 original databases, 86 collections and 134
documents. The two MongoDB snapshot files were byte-identical.

**Strict group inventory comparison failed.** Seven original groups with
empty commit sets disappeared from Kafka's listing. The broker loaded
each with zero members at 13:56:44 Panama time. At 14:06:44 its scheduled
group metadata cleanup generated seven tombstones with matching
partition counts (10, 14, 22, 32, 33 and 41, with two on 33). This accounts
for the listing difference without a committed-position change. No
group recreation or offset operation was performed. Original group-list
equality remains a caveat for owner review.

Both original containers returned to stopped (Kafka exit 143, MongoDB
exit 0), with matching IDs and volume names and paths. The approved
architecture SVG, Compose file, dependency lockfile and workflow matched
the accepted revision byte for byte. Snapshots and the broker excerpt
are retained under `.runtime/day4`.

```bash
docker compose start kafka mongodb
node .runtime/day3/retained-scan.cjs > .runtime/day4/kafka-before.log
node .runtime/day3/c01/mongo-snapshot.cjs > .runtime/day4/mongo-before.json
node .runtime/day3/retained-scan.cjs .runtime/day4/kafka-before.log > .runtime/day4/kafka-after.log
node .runtime/day3/c01/mongo-snapshot.cjs .runtime/day4/mongo-before.json > .runtime/day4/mongo-after.json
cmp .runtime/day4/mongo-before.json .runtime/day4/mongo-after.json
bash scripts/infra.sh stop
docker compose ps -a
docker volume inspect p2-revenue-learning-analytics_kafka-data p2-revenue-learning-analytics_mongodb-data
shasum -a 256 -c .runtime/lockfile.sha256
git diff --exit-code HEAD -- docs/architecture/application-architecture.svg compose.yaml package-lock.json .github/workflows
git diff --check
```

The Day 3 scan's Kafka comparison recorded the original-group mismatch and
exited before its final retained-record scan. The initial pre-test scan
recorded its bounds and finished. All runtime tests used synthetic fixture
names. The only original-topic test operation was the existing read-only
dependency metadata probe.

| Capability | Criterion | Day 4 evidence and remaining boundary |
| --- | --- | --- |
| C4/C5 | AC1 · Confirm $100 | Verified in the retained confirmed purchase report and the net report's gross. |
| C4 | AC2 · Purchase duplicates | Verified in purchase integration and end-to-end regression. |
| C4/C5 | AC3 · $30 refund leaves $70 | Verified through the scoped net report after durable reconciliation. |
| C4 | AC4 · Refund duplicates | Verified for identical and fresh-ID delivery, including early duplicates. |
| C3/C4/C7 | AC5 · Immutable identity conflict | Verified locally by rejection and held Kafka positions. Durable quarantine remains deferred. |
| C4 | AC6 · Cumulative refund cap | Verified by independent-client concurrency, exact-cap application, over-cap rejection and transaction rollback. |
| C3/C6/C7 | AC7 · Interruption | Verified by natural redelivery after known durable persistence. Ambiguous MongoDB commit recovery remains deferred. |
| C6/C8 | AC8 · Authorized replay | Deferred. The owner scope authorizes natural redelivery. |
| C6/C7 | AC9 · Delayed refund | Verified with durable pending cases, restart, concurrent arrival and reconciliation, and historical coverage holds. |
| C1/C5 | AC10 · Tenant authorization | Verified for admission, reconciliation and both report endpoints. |
| C2/C3/C7 | AC11 · Live integration and position | Verified within one local failure domain. Original commit positions matched with the group-list caveat above. |
| C8 | AC12 · Evidence and audit | Partial. Local regression and documentation are recorded. Remote CI and independent learner proficiency remain open. |

P2-T03 remains active for learner practice and owner review of the
group inventory caveat. P2-T04 remains pending. Guided implementation used
100% CHEAT MODE with AI assistance. The [learner handoff](HANDOFF.md#day-4-learner-handoff)
reserves coding, debugging and failure defense for the learner.

### Day 4 effort and budget

Measured AI-assisted elapsed time from the first timestamp at 13:56:13
to this checkpoint at 14:11:35 Panama time was 15m 22s.
This interval includes runtime waits. Initial task and preflight review
before the first timestamp remains unmeasured. With the separate 1m 15s
discovery entry, the recorded remaining Day 4 allocation is 133m 23s of
150m and the implementation balance is 531m 42s of 600m. Publication
effort remains separate. Independent Day 4 learner time is unreported
and excluded from the calculation.

## P2-T03 applied refund count exercise

The owner authorized bounded guided coding in 100% CHEAT MODE on
December 2, 2026. Local HEAD and origin/main both point to
`41a0b460f7fdd202dc2c1e14f70bbebbc5673ce7`. The locally verified Day 4
implementation is the exercise baseline. The tracker keeps P2-T03 as the
sole active ticket.

| Source, mastery priority and responsibility | First-person customer reasoning |
| --- | --- |
| A · OWN · `PurchaseLedger.netRevenue` · C4/C5, AC3/AC4/AC6 | I count each distinct applied effect while totaling its amount in one snapshot. Pending, rejected and historical coverage cases leave this count unchanged. |
| A · OWN · `FinancialPipeline.netRevenue`, `PurchaseReportController.netRevenue` · C1/C5, AC10 | I keep the credential-derived scope and forward the same report fields through the existing path. |
| B · HANDOFF/VERIFY · refund ledger integration and refund reconciliation e2e · C2/C3/C6/C7/C8, AC5/AC9/AC11/AC12 | I first prove the response field is missing, then show that ledger decisions, broker positions, retained data and report values survive the change. |

The allowed source change is the ledger's snapshot accumulator and return
type. The affected evidence includes the two refund test files, runbook,
progress and handoff. Verification uses pinned local runtime and isolated
synthetic fixtures. Financial persistence, reconciliation, owner acceptance,
administrative recovery, remote CI and publication stay outside scope.

### Applied refund count RED and GREEN

```bash
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
npm run build
node --test dist/test/e2e/refund-reconciliation.test.js dist/test/integration/refund-ledger.test.js
shasum -a 256 -c .runtime/day4/applied-count/source-before.sha256
```

RED exited 1 with five expected failures. The expected field was absent
from the two HTTP responses and three ledger reports, while their existing
amounts matched. Every application source checksum matched the pre-exercise
manifest. RED fixture suffixes were `8adaa4dd6eb5` for reconciliation,
`4121400f86d9` for applied redelivery, `7ba0b25c432c` for the cap race,
`4990dbed0893` for rollback and `64f8fae9caec` for concurrent reconciliation.

GREEN adds one BigInt increment per document visited by the existing
tenant/source-scoped refund effects cursor and serializes that count as a
decimal string. The cursor, MongoDB snapshot session, query, financial
writes and cleanup retain their behavior. The pipeline already forwards the
ledger result, and the controller already spreads the totals object into
the HTTP response. The confirmed purchase report still has its original
response shape. The separate applied-redelivery fixture preserves the
reconciliation fixture's committed-next-7/broker-end-8 conflict checkpoint.

All five focused GREEN cases passed. The HTTP tests showed count "0"
during pending and both early retries, count "0" for Academy B, and the
settled Academy A amounts "10000", "3000", and "7000" with count "1".
Historical coverage, exact large totals, and the held conflict retained
count "1". Applied redelivery preserved the complete effect document
and count "1" across identical and fresh event IDs, with committed next
and broker end both 4. The live integration checks observed count "1"
after the $60 race and its retries, count "2" at the $100 cap and after
rejecting an extra cent, and count "2" with amount "9000" after concurrent
reconciliation. The rollback case returned count and applied amount "0".

| Synthetic fixture | Focused GREEN suffix | Regression suffix |
| --- | --- | --- |
| Delayed reconciliation and conflict | `0fc2d7f50030` | `3de5896bfab4` |
| Applied redelivery | `b6f061ba4bd7` | `046c34d3fe6a` |
| Cumulative cap | `b7379824dc79` | `eace3cdc099f` |
| Receipt rollback | `e1dad6891cbf` | `67b024585770` |
| Concurrent reconciliation | `5065fe924d35` | `b855d812fd13` |

The suffixes identify `p2_analytics_<suffix>` databases. The two HTTP
fixtures also use topic `financial.events.v1.<suffix>` and group
`p2-financial-consumer-<suffix>`. The exercise's only application source
delta is `src/ledger/purchase-ledger.ts`.

### Applied refund count regression and independent snapshots

On Darwin ARM64 with pinned Node.js 24.23.0 and npm 11.21.3, preflight,
type checking and build passed. The full regression passed 40 unit,
8 live integration, 5 end-to-end and 6 C01 compatibility cases. The
exercise logs and fixture identifiers are retained in
`.runtime/day4/applied-count/{red,green-focused,green-regression}.log`.

```bash
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
npm run preflight
npm run typecheck
npm run build
node --test dist/test/e2e/refund-reconciliation.test.js dist/test/integration/refund-ledger.test.js
npm run test:unit
npm run test:integration
npm run test:e2e
node --test dist/test/day3/campaign-correction.test.js
```

The fresh baseline and after scans both completed. They matched all 62
original topic names, positions on 61 financial topics, all 54 original
group names and commit sets, and SHA-256 fingerprints of all 184 original
decoded broker records. The after scan read 241 records including the
new fixtures. The independent Kafka report lists inventory, commits and
records separately. MongoDB snapshots matched byte for byte across 81
original databases, 187 collections and 266 documents. Both original
containers returned to stopped with matching IDs, exit codes and volume
paths. The approved architecture SVG, Compose file, lockfile and workflow
matched the published baseline. The pre-existing Day 4 evidence files
matched their pre-exercise hashes.

```bash
evidence=.runtime/day4/applied-count
docker compose start kafka mongodb
node "$evidence/retained-scan.cjs" > "$evidence/kafka-before.log"
node .runtime/day3/c01/mongo-snapshot.cjs > "$evidence/mongo-before.json"
# Run RED and the pinned regression between the two snapshots.
node "$evidence/retained-scan.cjs" > "$evidence/kafka-after.log"
python3 "$evidence/compare-kafka.py" "$evidence/kafka-before.log" "$evidence/kafka-after.log" > "$evidence/kafka-comparison.json"
node .runtime/day3/c01/mongo-snapshot.cjs "$evidence/mongo-before.json" > "$evidence/mongo-after.json"
cmp "$evidence/mongo-before.json" "$evidence/mongo-after.json"
bash scripts/infra.sh stop
docker compose ps -a
cmp "$evidence/containers-before" "$evidence/containers-after"
cmp "$evidence/volumes-before" "$evidence/volumes-after"
shasum -a 256 -c "$evidence/prior-day4-evidence.sha256"
shasum -a 256 -c .runtime/lockfile.sha256
git diff --exit-code HEAD -- docs/architecture/application-architecture.svg compose.yaml package-lock.json .github/workflows
git diff --check
```

The earlier group inventory failure and incomplete retained-record scan
remain open for separate authorized diagnostic review. The new snapshots
establish preservation across this exercise. They cover the local P2
fixtures and decoded Kafka record fields. Remote CI and independent
practice stay open under AC12. P2-T03 stays in progress with owner
acceptance open. The next checkpoint is the [separate learner debugging
and catastrophic failure defense](HANDOFF.md#applied-refund-count-exercise-checkpoint).

### Applied refund count effort

Measured exercise AI-assisted elapsed time was 9m 05s from 14:22:26
through 14:31:31 Panama time, including test and tool waits.
The original 30-minute learner assignment, 150-minute Day 4 allocation and
600-minute implementation budget remain in force. The recorded Day 4
balance is 124m 18s and overall balance is 522m 37s. Independent learner
elapsed time is unreported and excluded.

## P2-T03 final diagnostic investigation

The owner authorized read-only diagnostic verification on December 2, 2026
against published baseline `41a0b460f7fdd202dc2c1e14f70bbebbc5673ce7` and
the retained local P2-T03 implementation. P2-T03 remains the sole active
ticket. Owner acceptance is open and P2-T04 remains pending.

| Source, mastery priority and responsibility | First-person customer reasoning |
| --- | --- |
| A · OWN · refund reconciliation end-to-end evidence · C3/C4/C5/C7, AC3/AC4/AC5/AC11 | I match the original $30 refund to its effect and use committed next and broker end to explain the conflicting record that remains unfinished. |
| B · COLLABORATE · scanner, committed offsets and broker coordinator logs · C2/C3/C6/C7, AC7/AC9/AC11 | I separate changes in consumer group metadata from changes in processing positions and financial records. I state which evidence supports the cleanup attribution. |
| B · HANDOFF/VERIFY · prior and fresh snapshots · C8, AC12 | I preserve the original failure, complete the record comparison in a separate observation, and leave the acceptance decision with the owner. |
| C · UNDERSTAND · ambiguous MongoDB commit defense · C3/C6/C7 | I explain what an independent read of durable refund state and Kafka positions could establish after a lost commit response. |

The bounded change affects evidence, progress and handoff documentation.
Diagnostics use existing read-only scanners, a separate ignored output
directory and the existing Kafka service. The scope preserves tracked
source, verification scripts, offset state, financial records and volumes.

### Learner diagnostic and failure defense

The learner-supplied output matches the retained GREEN fixture
`3de5896bfab4`. Its worker logged `Conflicting immutable refund identity`.
The original refund was at partition 0, offset 0. The first settled net
was "7000" with applied refund count "1". The final committed next was
"7" and broker end was "8", so offset 7 remained unfinished. The e2e
assertions verify the first settled response and the unchanged final
report after the conflicting delivery. The fresh Kafka snapshot also
observed that group's next 7 and topic end 8. The learner completed
**guided hands-on debugging**.

The ambiguous MongoDB refund commit response defense is **guided conceptual
learning**, as supplied by the owner. The distinction in the exercise is
between evidence of a durable receipt, case, refund effect and financial
state, and uncertainty when a commit response is lost. AC7 exercised
redelivery after known durable persistence. Ambiguous commit recovery has
no fault-injection result. Independent proficiency remains unassessed.
Learner elapsed time is unreported.

### Original group inventory and cleanup correlation

The original strict comparison failed before the post-test retained-record
scan. Its unchanged `kafka-after.log` has only the starting snapshot.
The original before inventory listed 47 groups. The after inventory
listed 54, comprising 40 surviving original groups and 14 new fixture
groups. Every existing committed-offset set in the original 40
commit-bearing groups matched. The seven missing groups each had an
explicit empty set and each loaded with zero members in the broker log.

| Missing group ID | Original committed-offset set | `__consumer_offsets` partition in broker log |
| --- | --- | --- |
| `p2-financial-consumer-02b5211427c7` | `[]` | 14 |
| `p2-financial-consumer-2a4bee0db0da` | `[]` | 22 |
| `p2-financial-consumer-305fcbe3c074` | `[]` | 41 |
| `p2-financial-consumer-ae3d064e2e74` | `[]` | 32 |
| `p2-financial-consumer-ddcaed07e714` | `[]` | 33 |
| `p2-financial-consumer-e67558215c7c` | `[]` | 33 |
| `p2-financial-consumer-e70565ca9427` | `[]` | 10 |

At 13:56:44 Panama time, the broker logged each group ID and its internal
partition. At 14:06:44 the coordinator logged group metadata cleanup on
the same partitions, with two tombstones on partition 33 and one on each
of 10, 14, 22, 32 and 41. The startup configuration gives a 600,000 ms
cleanup interval and 50 internal offsets partitions. The missing names,
empty sets, timestamps and per-partition tombstone counts are direct
observations. Attribution of each disappearance to that cleanup is a
strong inference because the cleanup entries report partition totals and
omit tombstone keys. The original strict inventory failure stands.

### Fresh historical record comparison

The original scanner uses KafkaJS 2.2.4, administrative topic and offset
reads, and direct broker Fetch requests from each snapshotted low
boundary to its high boundary. Its scan loop is bounded by 30 seconds,
100 Fetch requests and 10,000 records, with a 250 ms maximum wait and a
1 MiB fetch limit. The original comparison argument checked group commit
arrays before Fetch, so a missing group compared as absent against an
empty array and halted the record phase.

The fresh run supplied no historical comparison argument. It read
241 summaries across 76 financial topics and 192 partitions in 75 Fetch
requests. It reached every snapshotted end and its opening and closing
snapshots matched. The diagnostic created no Kafka consumer group
membership and advanced no offsets. Compared independently to the original
baseline, all 132 record summaries and all 135 partition boundaries from
47 original financial topics matched. All 40 original commit-bearing
groups still matched. The same seven original empty groups remain absent.
The fresh topic, group and offset inventory also matched the applied-count
exercise's after snapshot.

The historic baseline recorded each record's offset, schema version,
event ID and campaign length. Fourteen summaries also recorded the actual
campaign ID because its length was 33–64. The baseline recorded
`statusByGroup`, which derives from the corresponding group observations.
The record comparison excludes that derivation and checks the group
inventory and committed offsets separately. Kafka keys, headers, timestamps
and full payload bytes were outside the historical summary. The result
establishes equality of those recorded summary fields and boundaries.
The later 184-record decoded-message digest check applies to its own
baseline.

### Verification harness review

The applied-count harness captures complete scans independently and then
prints separate group-inventory, committed-offset and record comparisons
before asserting final status. That addresses the earlier fail-fast
weakness for metadata differences **between completed scans**. The scanner
still asserts equality of its entire opening and closing snapshots before
printing coverage, and the Python reader also requires full snapshot
equality. A group-only change **during** one scan can still suppress the
independent data verdicts. The smallest justified improvement is to emit
coverage and separate within-scan group metadata drift from financial
positions and commits before returning the strict final status. Keep the
existing checks for complete record coverage and stable financial
positions. The harness review made no code or script changes.

### Commands and restoration

Pinned Node.js 24.23.0 ran the existing scanner on Darwin ARM64 with the
retained Kafka 4.3.2 service. Kafka alone was started. It returned to
exited 143, and MongoDB stayed exited 0. Container identity, status,
exit codes, volume names and mountpoints matched. Original evidence and
application and test source passed SHA-256 checks. Local HEAD and
origin/main still point to the published baseline.

```bash
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
evidence=.runtime/day4/final-diagnostic
rg -n '3de5896bfab4.*Conflicting immutable refund identity|Refund reconciliation evidence.*3de5896bfab4' .runtime/day4/applied-count/green-regression.log
rg -n 'offsets.topic.num.partitions|offsets.retention.check.interval.ms' .runtime/day4/kafka-container.log
docker compose ps -a
docker compose start kafka
docker compose exec -T kafka /opt/kafka/bin/kafka-broker-api-versions.sh --bootstrap-server kafka:9092 --command-config /dev/stdin <<<'request.timeout.ms=3000
default.api.timeout.ms=5000'
node .runtime/day3/retained-scan.cjs > "$evidence/kafka-fresh.log" 2> "$evidence/kafka-fresh.stderr"
docker compose stop kafka
docker compose ps -a
cmp "$evidence/containers-before" "$evidence/containers-after"
cmp "$evidence/volumes-before" "$evidence/volumes-after"
shasum -a 256 -c "$evidence/prior-evidence.sha256"
shasum -a 256 -c "$evidence/source-tests-before.sha256"
git diff --check
```

Inline Python compared the `BEFORE` entries of
`.runtime/day4/kafka-{before,after}.log` and parsed the matching coordinator
lines in `.runtime/day4/kafka-container.log` into
`original-inventory.json`. A second inline Python comparison verified
coverage, original topic boundaries, commit sets and selected record fields
against `kafka-fresh.log`, and checked the fresh inventory against
`.runtime/day4/applied-count/kafka-after.log`. Its results are in
`retained-record-comparison.json`. All new output is under
`.runtime/day4/final-diagnostic`.

### Engineering acceptance recommendation

**Recommend ACCEPT WITH CAVEATS for the bounded P2-T03 local implementation.**
The completed record comparison closes the earlier retained-record
verification gap for the captured fields. The prior inventory failure and
the scope of the cleanup inference remain part of the audit record.
The earlier C1–C8 and AC1–AC12 classifications continue to apply. AC11's
local position and record-summary evidence is now complete at the stated
scope. AC12 remains partial with guided coding, guided hands-on debugging
and guided conceptual failure defense documented. Remote CI and
independent learner proficiency remain open. AC8 administrative replay,
historical ledger migration, ambiguous-commit injection and recovery proof,
durable conflict quarantine, production controls and production-scale
or business-impact validation remain outside the observed evidence.
Existing approved asset handoff gaps remain open. The owner retains
the acceptance decision. P2-T03 stays active and P2-T04 stays pending.

### Final diagnostic effort

Measured AI-assisted diagnostic elapsed time was 3m 25s from 14:35:57
through 14:39:22 Panama time, including tool and broker waits.
Added to the prior recorded 77m 23s, cumulative implementation effort is
80m 48s. The recorded Day 4 balance is 120m 53s of 150m, and the
overall balance is 519m 12s of 600m. Learner elapsed time is unreported
and excluded. The original learner allocation remains 30 minutes.

## P2-T03 owner acceptance and Day 4 closeout

On December 2, 2026 the owner accepted the bounded local P2-T03
implementation **WITH CAVEATS**. The accepted published parent is
`41a0b460f7fdd202dc2c1e14f70bbebbc5673ce7`. The scope updates the tracker
and engineering documentation, checks retained local evidence and
protected files, and prepares the GitHub candidate for owner review.

The accepted scope covers natural Kafka redelivery after known durable
MongoDB persistence, immutable purchase and refund effects, atomic
cumulative refund enforcement under concurrent clients, and durable
pending reconciliation across restart. Admission, reconciliation and
reporting stay tenant-scoped. Gross, applied refunds, net revenue and
`appliedRefundCount` are exact decimal strings from one authorized net
report snapshot. Confirmed purchase reporting and C01 campaign
compatibility are covered by the retained regression.

The tracker records P2-T01, P2-T02 and P2-T03 as
`accepted_with_caveats`, P2-T01-C01 as `accepted` and P2-T04 as
`pending`. The active pointer is null and the work-in-progress limit is
one. [The Day 4 acceptance matrix](#phases-35--reconciliation-scoped-net-revenue-and-regression)
and [final diagnostic review](#engineering-acceptance-recommendation)
preserve C1–C8 and AC1–AC12. The owner decision closes the bounded ticket
without extending the observed scope.

### Closeout verification

The current pinned preflight passed on Darwin ARM64 with Node.js
24.23.0, npm 11.21.3, Docker Engine 29.9.3 and Compose v5.7.0. HEAD and
the local origin/main reference matched the accepted published parent.
Read-only review matched the prior successful type check and build, all
59 passing cases (40 unit, 8 live integration, 5 end-to-end and 6 C01)
and all five expected applied-refund-count RED failures followed by five
focused GREEN passes. The RED source checksum record and the final
source and test manifest both passed their respective checks.

Recomputing the newer Kafka comparison matched 184 original decoded
record fingerprints, original group inventory and committed offsets.
The MongoDB snapshot files matched byte for byte for 266 original
documents. The earlier strict Kafka group inventory check still failed.
The seven missing groups each had an empty commit set. The matching
internal partition counts strongly support scheduled metadata cleanup.
Individual tombstone keys remain unverified. The independent final scan
matched all 132 historical record summaries, 135 original financial
partition boundaries and all original committed offsets. Its historical
baseline captured selected record fields.

Read-only inspection matched the prior stopped state, container IDs, exit
codes and retained volume names and paths. Kafka stayed exited 143 and
MongoDB stayed exited 0. Application and test source matched the final
diagnostic manifest. The approved architecture SVG, Compose configuration,
dependency manifest, lockfile, scripts and workflow matched the accepted
parent. Closeout used retained live execution evidence.

```bash
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
evidence=.runtime/day4/closeout
npm run preflight
docker compose ps -a
docker inspect --format '{{.Id}} {{.Name}} {{.State.Status}} {{.State.ExitCode}}' $(docker compose ps -aq kafka mongodb) > "$evidence/containers"
docker volume inspect --format '{{.Name}} {{.Mountpoint}}' p2-revenue-learning-analytics_kafka-data p2-revenue-learning-analytics_mongodb-data > "$evidence/volumes"
cmp .runtime/day4/final-diagnostic/containers-after "$evidence/containers"
cmp .runtime/day4/final-diagnostic/volumes-after "$evidence/volumes"
shasum -a 256 -c .runtime/day4/final-diagnostic/source-tests-before.sha256
shasum -a 256 -c .runtime/day4/final-diagnostic/prior-evidence.sha256
shasum -a 256 -c .runtime/day4/applied-count/prior-day4-evidence.sha256
python3 .runtime/day4/applied-count/compare-kafka.py .runtime/day4/applied-count/kafka-before.log .runtime/day4/applied-count/kafka-after.log > "$evidence/applied-count-comparison.json"
cmp "$evidence/applied-count-comparison.json" .runtime/day4/applied-count/kafka-comparison.json
cmp .runtime/day4/applied-count/mongo-before.json .runtime/day4/applied-count/mongo-after.json
shasum -a 256 -c .runtime/lockfile.sha256
git diff --exit-code HEAD -- compose.yaml package-lock.json package.json .github/workflows scripts docs/architecture/application-architecture.svg
git diff --check
```

Inline assertions checked exact tracker statuses, suite counts, RED failure
fields, evidence totals and the earlier inventory discrepancy. Results are
retained in `.runtime/day4/closeout/retained-checks.json`.

### Accepted caveats and learner evidence

Day 4 implementation and applied-refund-count coding were guided
AI-assisted work in 100% CHEAT MODE. Guided hands-on refund conflict
debugging is complete. Ambiguous MongoDB refund commit response defense
was guided conceptual learning. Independent coding and debugging
proficiency remain unassessed. Learner elapsed time is unreported.

| Criterion or area | Remaining caveat |
| --- | --- |
| C6/C8 · AC8 | Administrative replay remains deferred. |
| C3/C6/C7 · AC7 | The live recovery case follows known durable persistence. Ambiguous MongoDB commit fault injection remains untested. |
| C4/C5/C6 · AC3/AC5/AC9 | Historical ledger migration and durable conflict quarantine remain deferred. |
| C8 · AC12 | Remote CI is unobserved. Full image security review and the previously recorded development dependency advisories remain open. |
| C1/C2/C3 | Local MongoDB runs without database credentials and broker transport is plaintext within the trusted local topology. Production identity, encrypted transport and resilience remain unverified. |
| C7/C8 · AC11/AC12 | The remaining harness improvement is to report group inventory, committed offsets and retained records independently when group metadata changes during a scan. Implementation requires separate scope approval. |
| C8 · Portfolio and outcomes | Missing original architecture assets remain open. Production scale, resilience and business impact remain unverified. The business targets and capacity model retain their original limits. |

### Day 4 closeout effort

Measured AI-assisted closeout elapsed time was 2m 37s from 14:43:42
through 14:46:19 Panama time, including verification waits. Added to
80m 48s, cumulative recorded implementation effort is 83m 25s. The
Day 4 balance is 118m 16s of 150m, and the overall balance is 516m 35s of
600m. Publication effort is tracked separately. Unreported learner
elapsed time is excluded.

## Day 5 · P2-T04 local engineering evidence

Baseline `3d1a7c5480e02af1e6d854e822c8f2612d7997c8` on
`CEAG0712/revenue-learning-analytics` matched local HEAD, origin/main and the
actual GitHub main ref. The entry worktree was clean. Node.js 24.23.0 and
npm 11.21.3 ran on Darwin ARM64 with Docker Engine 29.9.3, Compose 5.7.0,
Kafka 4.3.2 and MongoDB 7.0.48. Docker Desktop needed to be opened before
the initial preflight, which then passed with the project containers stopped.
The active pointer now names P2-T04. The 8,154-byte original application SVG
retains SHA-256
`3edf07aaa18090a1f291c4af98002ebc0054c16eca71853fa9c84dc135aa3d2e`.
The approved lockfile retains SHA-256
`35051cb3011215899fbedbfc979b60a093d9eddc103083a45a228f4fc4089bcf`.
Compose, the financial application and the accepted existing test sources
match their baseline.

### Harness and full regression

Reviewed the Day 4 original and applied-count scanners and applied-count
Python comparator. The original optional historical assertion could halt
before Fetch. The newer scanner could Fetch but still suppress its coverage
verdict by asserting equality of opening and closing group inventories.
The focused RED case retained the legacy assertion and removed an empty group
from the closing inventory during the synthetic Fetch. It exited 1 with the
expected equality failure. GREEN preserves independent verdicts for group
inventory, committed offsets, partition boundaries and record completeness,
with strict overall failure on lost required invariants. The tracked report
includes decoded-message SHA-256 fingerprints and per-group financial offsets.
A group observed with an empty commit set differs from an unavailable offset
observation. The lifecycle change was simulated deterministically. Both live
scans finished with stable opening and closing inventories. The read-only
diagnostic uses pinned KafkaJS internals, no group membership and no offset
or retention mutations. It samples independent observations around the scan,
so transient changes between observations and production behavior remain
outside the evidence.

| Check | Result |
| --- | --- |
| `npm run preflight`, `npm run typecheck`, `npm run build` | Passed |
| `npm run test:unit` | 40/40 |
| `npm run test:integration` | 8/8 |
| `npm run test:e2e` | 5/5 |
| `node --test dist/test/day3/campaign-correction.test.js` | 6/6 |
| `node --test test/verification/retained-kafka.test.cjs` | 1 expected RED failure before GREEN, then 12/12 GREEN focused cases separately |
| `node scripts/retained-kafka.cjs scan` before and after, then `compare` | Exit 0 for both scans and the comparison. 241 original record fingerprints across 192 partitions in 76 financial topics matched. The 69 original commit-bearing groups kept their offsets. The 11 new fixture groups and 11 new financial topics were reported separately, with zero group removals. The closing scan covered 283 records across 217 partitions. |
| Retained MongoDB fingerprint helper and byte comparison | 432 original documents across 308 collections and 109 databases matched. The after capture was limited to original databases. |
| Cross-check against the newer Day 4 capture | All 241 decoded-message fingerprints, 192 partition boundaries and 266 original MongoDB document fingerprints matched the retained capture. |
| `bash scripts/infra.sh stop` and Docker container and volume inspection | The original Kafka and MongoDB containers returned to exited 143 and exited 0. Container identities, volume names and mount paths matched before, after and Day 4 publication. |

The plain before and after reads, suite outputs and command exit statuses are
under ignored `.runtime/day5/`. The scanner emitted a Node negative timeout
warning during capture and returned complete successful observations. The
two retained Day 4 integrity manifests still verify. The initial Day 4
seven-group inventory failure stands. Those groups had no committed offsets,
and broker cleanup remains the supported inference, with individual tombstone
keys unverified. The earlier 132-record comparison covered the recorded
historical summary fields. Day 5 digest equality covers decoded Kafka message
fields in the later baseline.

### Security and remote CI

- `npm audit --omit=dev --json` exited 0 with zero runtime findings at review.
  The full `npm audit --json` exited 1 with 18 moderate development
  dependency-tree entries, all on the Jest/test tooling paths. There were
  four direct advisories for locked `glob` 13.0.7 and 10.5.0 and
  `minimatch` 10.2.6 and 9.0.9, including one additional minimatch
  advisory compared with the earlier recorded inventory.
  [Glob cancellation](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4)
  [Glob pattern bounds](https://github.com/advisories/GHSA-qxr8-q827-836c)
  [Minimatch resource use](https://github.com/advisories/GHSA-g3hv-75wg-m249)
  [Minimatch escaping](https://github.com/advisories/GHSA-c859-jr93-m5j4)
- Local image inspection matched the approved Kafka digest
  `sha256:852a0d49fc4e656b022e7f23785411802c9a088c78a7c5e39f33969de9c227a7`
  and MongoDB digest
  `sha256:41e8195b2791692695e1dc9bd21cd51d0a3af05fff8ace9304a5c1acf94f1ae1`.
  Registry manifest reads confirmed Linux AMD64 and ARM64 children for
  both pins. Docker Scout 1.28.0 generated local ARM64 SPDX inventories
  with 254 Kafka and 662 MongoDB package entries.
  Both `docker scout cves --exit-code local://...` commands exited 1 with
  a Docker sign-in requirement before producing vulnerability results.
  Trivy, Grype, Syft and OSV-Scanner were unavailable. A full CVE assessment
  remains **PARTIAL** and needs an authorized scanner with an advisory feed
  and review for each deployed platform.
  [Docker Scout CVE command](https://docs.docker.com/reference/cli/docker/scout/cves/)
- The HTTP app and both published service ports bind to loopback. Broker
  listeners use plaintext and MongoDB operates without authentication on the
  dedicated synthetic Compose network. Host processes and Compose peers are
  trusted. Scoped producer and reporting credentials are distinct, use
  hash comparison and are present only as local values or generated test
  fixtures. The example contains placeholders, `.env` is ignored and was
  absent, and diagnostics and snapshots are ignored under `.runtime/`.
  Production credentials, encrypted transport, replica resilience and
  operating controls are **DESIGNED** or **DEFERRED**.
- The workflow now invokes C01 after Compose is ready and runs focused
  harness checks in the build stage. Ruby YAML parsing and structural
  assertions passed. The workflow retains manual dispatch, read-only
  permissions, the pinned checkout with persisted credentials disabled,
  the pinned runtime, lockfile install, runtime audit, failure diagnostics
  and the always-run stop step. The pinned action uses Node.js 24 and
  requires Actions Runner 2.327.1 or later. The documented standard
  Ubuntu 24.04 x64 image includes Docker and Compose. The installer
  has the Linux x64 checksum. The 15-minute timeout was retained for the
  [observed hosted run](#final-p2-owner-acceptance).
  [Checkout runner requirement](https://github.com/actions/checkout)
  [GitHub runner image](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md)

### Capability and acceptance evidence matrix

| Capabilities | Acceptance criterion | Classification and current evidence |
| --- | --- | --- |
| C4 Financial execution, C5 Reporting and freshness | AC1 · Confirmed $100 purchase | **VERIFIED** locally. Purchase report e2e asserts one confirmed effect, 10,000 USD minor units and exact count. |
| C4 | AC2 · Purchase duplicate suppression | **VERIFIED** locally. Concurrent purchase-ledger tests preserve one effect and the purchase report stays stable on retry. |
| C4, C5 | AC3 · Net $70 after $30 refund | **VERIFIED** locally for scoped ledger effects. Refund e2e asserts exact gross, applied refunds, count and net. Historical migration is deferred. |
| C4 | AC4 · Refund duplicate suppression | **VERIFIED** locally for repeated delivery and identical refunds under a fresh event ID. |
| C4, C7 Observability and diagnosis | AC5 · Conflicting identities | **VERIFIED** local immutable conflict rejection and unadvanced processing position. Durable quarantine is deferred. |
| C4 | AC6 · Cumulative refund cap | **VERIFIED** with concurrent arrivals and reconciliation using the shared atomic update. |
| C3 Capacity and processing ownership, C6 Replay and reconciliation, C7 | AC7 · Recovery after persistence and before commits | **VERIFIED** for the live case after known durable MongoDB persistence. The next worker naturally redelivers and preserves one effect. Ambiguous commit fault injection remains untested. |
| C6, C8 Outcome and audit | AC8 · Authorized replay preserves totals | **DEFERRED**. Natural redelivery and read-only inspection have separate evidence. |
| C6, C7 | AC9 · Durable delayed refunds | **VERIFIED** locally. Refund cases persist and reconcile after purchase arrival, including restart and coverage holds. |
| C1 Intake and authority, C5 | AC10 · Cross-tenant authorization | **VERIFIED** through admission and authorized purchase and net revenue reports. Credentials establish tenant and source scope. |
| C2 Durable admission, C3, C7 | AC11 · Live dependencies and processing positions | **VERIFIED** in one local failure domain. The original Day 4 seven-group inventory failure remains open as a historical caveat. Day 5 live snapshots match original financial observations. During-scan group loss is **SIMULATED** in the focused test. |
| C8 | AC12 · Regression, observed CI, documentation and learner practice | **PARTIAL**. Local and hosted verification each passed 71 cases. Documentation and guided practice are complete. Independent proficiency and full image CVE review remain open. |

Production Kubernetes, Argo CD and AWS deployment and the capacity model stay
**DESIGNED**. Scale, reliability and realized financial improvement remain
unmeasured. The 200 active campaigns per day and $300,000 potential annual
advertising allocation improvement remain discovery targets. The byte-exact
primary SVG is available. Both original AWS views, the approved
delivery/recovery diagram and the approved financial-processing diagram
remain outstanding. See the [final owner decision](#final-p2-owner-acceptance).

## Day 5 publication candidate

The owner's learner terminal report names baseline
`3d1a7c5480e02af1e6d854e822c8f2612d7997c8`, Node.js 24.23.0, npm
11.21.3, Git 2.54.0, Docker Engine 29.9.3 ARM64 and Compose 5.7.0. It
reports passing preflight and 12 focused cases with zero failures in
64.0925 ms. It reports Kafka exited 143 and MongoDB exited 0. The test
duration is learner-supplied terminal evidence. Engineering compares the
versions, stopped state and result counts with a separate candidate run.

Guided hands-on verification is complete. The source walkthrough,
incomplete-evidence debugging and cross-system regional recovery tabletop
are guided conceptual learning. Independent proficiency remains unassessed.
Independent financial tracing exercises remain open. Learner elapsed time
is unreported.

### Retained Kafka utility limits

- The direct Fetch adapter relies on a private KafkaJS API and checks the
  pinned KafkaJS 2.2.4 version.
- SHA-256 fingerprints describe serialized decoded messages. Raw Kafka
  storage bytes are outside their scope.
- Record coverage assumes contiguous offsets in the inspected financial topics.
- Fixture naming conventions help classify additions. Fixture isolation
  requires separate evidence from the test setup and offset observations.
- The 30-second budget applies to record fetching. Connection, snapshots and
  teardown can extend the total utility runtime. An overdue Fetch is detected
  after it returns, and the utility does not independently cancel it.

## Final P2 owner acceptance

On December 4, 2026 the owner **accepted P2-T04 and the bounded P2
portfolio with caveats**. All five planned days are complete within
approved scope. The tracker is idle with a work-in-progress limit of one.
The [C1–C8 and AC1–AC12 matrix](#capability-and-acceptance-evidence-matrix)
records current verification boundaries. The documentation-only acceptance
successor preserves the tested implementation evidence.

The tested GitHub revision was `d144da7be51810b958b3383e02f9dabbb6f2b90d`,
with parent `3d1a7c5480e02af1e6d854e822c8f2612d7997c8`. GitHub main
and the local refs matched that revision at entry. The published
implementation contained the ten approved paths and used the accepted
publication identity. [Hosted run 47369634043](https://github.com/CEAG0712/revenue-learning-analytics/actions/runs/47369634043)
and [job 145168743545](https://github.com/CEAG0712/revenue-learning-analytics/actions/runs/47369634043/job/145168743545)
succeeded on the first manual attempt for that implementation revision.
The owner closeout successor has no separate remote CI observation.

| Hosted verification | Observed result |
| --- | --- |
| Runner | Standard Ubuntu 24.04.5 LTS x64, Actions Runner 2.338.2, image 20261129.29.1, Docker Engine 28.0.4 and Compose 2.38.2 |
| Runtime and installation | Node.js 24.23.0 and npm 11.21.3 checks passed. Lockfile installation added 422 packages. The runtime audit reported zero findings. |
| Build and tests | Type check and build passed. 40 unit, 12 focused harness, 8 live integration, 5 end-to-end and 6 historical compatibility cases passed. |
| Service readiness and shutdown | Pinned Kafka 4.3.2 and MongoDB 7.0.48 reached readiness. The shutdown step succeeded and stopped both services. |
| Duration | 2m 24s job and 2m 30s workflow. |

The same 71 cases passed in the retained local verification. One expected
harness RED failure preceded 12 GREEN passes. The live local preservation
check matched 241 original Kafka decoded-message fingerprints, 192 original
partition boundaries, committed offsets for 69 original groups and 432
original MongoDB document fingerprints. Eleven fixture groups and eleven
fixture topics were added separately. The original local containers were
stopped and both original volumes retained.

The Day 4 seven-group discrepancy remains in the record. Those groups had
no committed offsets. The broker observations support metadata cleanup as
an explanation. Individual tombstone keys remain unverified. The original
historical summary comparison covered selected fields, and the later
fingerprint evidence covers serialized decoded messages.

### Remaining caveats

- **Deferred** administrative replay (AC8), historical ledger migration
  and durable conflict quarantine. AC5 covers local rejection of immutable
  identity conflicts and preservation of processing position at rejection.
- **Verified locally** natural redelivery after known durable persistence
  (AC7). Ambiguous MongoDB commit fault injection remains untested.
- **Partial** AC12 with observed hosted CI and guided practice complete.
  Independent financial tracing and engineering proficiency are unassessed.
  Learner elapsed time is unreported.
- Development-only Jest paths still have 18 moderate dependency-tree
  entries across four advisories. Full image CVE review remains blocked
  by Docker Scout sign-in. Local Kafka is plaintext and local MongoDB
  is unauthenticated.
- The verifier uses a private API pinned to KafkaJS 2.2.4, compares
  serialized decoded messages, assumes contiguous offsets, and uses
  fixture names as a classification aid. Its 30-second Fetch budget
  excludes other phases, and overdue requests are detected on return.
- The byte-exact primary SVG is retained. The two original AWS views,
  original delivery/recovery diagram and original financial-processing
  diagram remain outstanding.
- AWS, Kubernetes and Argo CD architecture is **designed**. Production
  capacity, availability, resilience, deployment and business impact are
  unverified. The 200 daily campaigns and $300,000 annual allocation
  improvement remain discovery targets.
