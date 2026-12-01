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
