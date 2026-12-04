# P2-T01 learner and review handoff

Day 2 follows the 150-minute allocation within the 600-minute plan. The
financial responsibility is admitting an authorized academy's purchase and
recording durable evidence of its processing position. Gate 0 and artifact
decisions are in [decisions](architecture/decisions.md). Read [evidence](EVIDENCE.md)
for the observed working-tree baseline and results. The owner has accepted
the bounded Day 2 foundation with caveats.

## TryClaim walkthrough

| Inspected source and responsibility | First-person business explanation |
| --- | --- |
| A / OWN · `ProducerGuard.canActivate`, `EventsController.admit` · C1 | I use the bearer credential to select the academy and payment source. A producer who names another academy receives 403 before I send a financial event. A missing or invalid credential receives 401. |
| A / OWN · `parsePurchaseEvent`, `purchaseKey` · C1/C2 | I accept a version 1 purchase with positive integer US-dollar minor units. I normalize the timestamp, compare an immutable representation, and keep events for the same purchase on the same partition. |
| A / OWN · `FinancialPipeline.publish` · C2 | I wait for broker acknowledgment before telling the provider the event was admitted. If acknowledgment is uncertain, I return 503 and record the event identifier for investigation. |
| A / OWN · `FinancialPipeline.persistThenCommit` · C3/C7 | I store one integration record under tenant, source and event identity with a journaled majority write. I commit the next offset only after this outcome. A conflicting event leaves the partition's position at the unfinished record. |
| B / COLLABORATE · `compose.yaml`, `scripts/infra.sh` · C3 | I check the actual Kafka listener, topic metadata and MongoDB primary before reporting readiness. I can run the same startup checks without rebuilding the data volumes. |
| B / HANDOFF/VERIFY · `test/integration/dependencies.test.ts`, `test/e2e/admission.test.ts` · C7/C8 | I can show that the trained flow reached real dependencies and that rejected requests did not add a broker event. I hand over exact commands, offsets and limits. |
| C / UNDERSTAND · approved application architecture and capacity model · C4–C6/C8 | I can explain the next ledger, reporting and recovery responsibilities and the production topology. Capacity, failover and the $70 customer reporting path need their own evidence. |

A is independent design, coding, debugging, testing and defense. B is
maintenance and diagnosis. C is integration understanding. Responsibility
marks who owns the decision or verification, independently of learning depth.

## Mission 13 guided coding — GREEN complete

**SIMULATED policy change.** The learner reported guided RED. The agent
implemented and verified GREEN against the learner's existing tests.
Independent coding proficiency remains unassessed.

| Inspected source and responsibility | First-person business explanation |
| --- | --- |
| A / OWN · `PurchasePayload.campaignId`, `campaignIdentifier` · C1 | I enforce marketing's 32-character downstream limit at event validation. I preserve the identifiers used to track purchases, events and tenants. |
| B / HANDOFF/VERIFY · `npm run typecheck`, `npm run test:unit` · C8/AC12 | I prove the campaign boundary and preserve the 64-character regression checks. I keep the learner's test file so the passing result can be traced to the source change. |
| C / UNDERSTAND · prior live evidence in EVIDENCE.md | I can explain that this exercise verifies the input rule locally. The earlier integration record remains the source for Kafka and MongoDB behavior. |

## Mission 14 guided hands-on debugging — complete

The learner reproduced the timeout exception with a read-only topic
description, corrected the client configuration, and retrieved the expected
topic metadata. The supplied shutdown output showed Kafka exited 143 after
intentional stop and MongoDB exited 0. See the [terminal evidence](EVIDENCE.md).
Learner elapsed time is unreported. Independent debugging proficiency remains
unassessed.

| Inspected source and responsibility | First-person TryClaim in 100% CHEAT MODE |
| --- | --- |
| A / OWN · Kafka Admin client configuration, C3/C7 | I start with the exception site. The client validates the pair during construction. A 3,000 ms API deadline is shorter than the 5,000 ms request timeout, so the client cannot issue the description. |
| B / HANDOFF/VERIFY · corrected pair and topic metadata, C7/C8 | I keep the request timeout at 5,000 ms and set the API deadline to 10,000 ms. I verify the expected three partitions through the read-only reply, then distinguish the intentional service stop from an outage. |
| C / UNDERSTAND · financial persistence and offsets, C2/C3 | I use the prior live integration for financial record and offset evidence. The admin description measures topic metadata. A financial before-and-after comparison remains unperformed for Mission 14. |

## Mission 15 — owner review complete

**Owner decision: ACCEPT WITH CAVEATS for the bounded local foundation.**
The owner recorded Day 2 and Missions 1–15 complete within approved scope
on December 1, 2026. P2-T02 remains pending.

| Evidence and responsibility | First-person TryClaim in 100% CHEAT MODE |
| --- | --- |
| A / OWN · C1–C3, AC10/AC11, Mission 13 regression | I can trace an authorized purchase from broker acknowledgment to its durable record and committed offset on the prior local baseline. The campaign validator change has fresh type and unit results. Current-baseline live regression remains open. |
| B / COLLABORATE · C7/C8, AC12, security and CI | I can explain the prior zero runtime advisory count, the 18 moderate development entries and the prepared workflow. I carry remote execution, full image security review and missing original architecture views into the owner decision. |
| C / UNDERSTAND · C4–C6, project criteria and production design | I keep the refund, reporting, replay and recovery obligations visible and can explain what evidence they need. Production throughput, resilience and savings are unverified. |

Reviewed artifacts include the documented C1–C8 capability and AC1–AC12
acceptance matrices, the architecture showcase, and the manual CI definition.
AI-assisted guided GREEN and learner hands-on debugging are documented
separately. Both independent proficiency assessments remain open. See
[the owner acceptance record](EVIDENCE.md#final-owner-acceptance) for the
security, portfolio, remote CI, feature and production caveats.

## Day 3 — P2-T02 entry gate

P2-T02 has no activation authority from Day 2 acceptance. After separate
authorization, establish both entry checks before extending financial
processing.

| Entry check and responsibility | First-person TryClaim |
| --- | --- |
| **1. Current-baseline live integration regression · A / OWN · C1–C3, C7 / AC11–AC12** | I verify the current parser on real Kafka and MongoDB using the approved local path. I record the authorized response, the durable purchase record, and the committed position after persistence. I also verify that invalid or unauthorized submissions leave broker positions unchanged. |
| **2. Campaign validation backlog compatibility · A / OWN, B / HANDOFF/VERIFY · C3/C6/C7 / AC7/AC11** | I determine whether retained events use campaign identifiers of 33–64 characters. I exercise the prior-format boundary with isolated data and document how to handle affected events while preserving financial records and consumer positions. If compatibility is unproven, I bring the result to the owner before changing ledger processing. |

At the Day 2 closeout, both checks were planned and pending. The tracker
and preflight reflected the T01 verification snapshot. See the Day 3
results below for the observations and the proposed tracker transition.

## Day 3 entry gate results and owner review

**Gate 1 PASS. Gate 2 FAIL.** Both entry investigations are complete.
The 33–64 character historical version 1 range reproduced a processing
stop in isolated tests. The original retained scan found no affected
records. P2-T02 stays pending. See the commands, positions, data and
limits in [Day 3 evidence](EVIDENCE.md#day-3-entry-gate-verification).

| Source and engineering responsibility | First-person TryClaim in 100% CHEAT MODE |
| --- | --- |
| A / OWN · `EventsController.admit`, `FinancialPipeline.publish`, `test/e2e/admission.test.ts` · C1/C2, AC10/AC11 | I authenticate the academy, reject unauthorized or invalid submissions before publication, and wait for broker confirmation before returning 202. I can show the same partition positions before and after the rejected requests. |
| A / OWN · `parsePurchaseEvent`, `FinancialPipeline.persistThenCommit` · C3/C7, AC7/AC11 | I can trace a valid purchase from offset 0 to its majority-journaled integration record and committed next offset 1. A longer historical campaign ID currently fails before the write, so I also leave the next purchase waiting. |
| B / COLLABORATE · bounded Kafka Fetch and OffsetFetch · C3/C7, AC11 | I use each group's committed next offset to separate its historical records from its waiting purchases. I verify that my inspection and isolated tests leave the original positions intact. |
| B / HANDOFF/VERIFY · `test/day3/campaign-compatibility.test.ts` and the fixture logs · C7/C8, AC12 | I can show HTTP 400 with no broker change for 33, 64 and 65. On a separate test topic, I can show which offset blocked the worker and verify that MongoDB stayed empty. |
| C / UNDERSTAND · version 1 wire contract and proposed compatibility ticket · C4–C6/C8 | I retain the shorter rule for new submissions and preserve the original campaign ID when reading an older allowed purchase. I reserve a new schema version for a change to the wire contract. |

The learner can validate the evidence by finding the 64-character test's
acknowledged offset, the failure at that position and its group's missing
commit, then tracing the 32-character success from the durable log through
the commit log. A guided debugging exercise can locate where the parser
rejects a historical value, name the first durable operation that is
skipped and predict the readiness status and committed position before
checking the logs. Both exercises await the learner. AI-assisted
execution through shutdown verification was 5m 19s. Learner time was 0m
for this checkpoint.

### Tracker and onboarding proposal at the original Day 3 checkpoint

This records the proposal before the accepted C01 transition below.

`feature_list.json` still marks P2-T01 `in_progress` and sets
`active_task_id` to `P2-T01`. The AGENTS.md opening repeats that active
status. `scripts/preflight.sh` asserts it and assumes P2-T01 is the only
non-pending task. README.md's “current ticket” wording and the runbook's
P2-T01 setup and preflight references still point onboarding at the
foundation ticket. PROGRESS.md's introductory unborn-main statement has
been made historical. The unborn and uncommitted references in the older
EVIDENCE.md sections describe the Day 2 observations and are preserved.

After owner authorization, represent P2-T01 as accepted with caveats using
an agreed terminal status, set `active_task_id` to `null` while work
awaits activation, and keep P2-T02 through P2-T04 pending. Align the
onboarding wording and the preflight tracker check with zero or one
active ticket. Activate only the bounded compatibility correction after
its own owner authorization. Re-run both entry gates before revisiting
P2-T02. The tracker, onboarding instructions and preflight logic are
untouched at this checkpoint.

## P2-T01-C01 corrective handoff

The owner authorized the bounded Day 3 compatibility correction. The
earlier Day 3 failure remains evidence for the original code. See the
[corrective evidence](EVIDENCE.md#p2-t01-c01-historical-compatibility-correction)
for RED, GREEN and the fixture positions.

| Source and engineering responsibility | First-person TryClaim in 100% CHEAT MODE |
| --- | --- |
| A / OWN · `PurchasePayload.campaignId` and `EventsController.admit` · C1/C2 | I apply the 32-character policy to a new academy submission. When I read a version 1 Kafka record, I use the original campaign identifier rule and preserve the value byte for byte. |
| A / OWN · `FinancialPipeline.persistThenCommit` · C3/C7 | I can show where I check the purchase routing key, compare the immutable event, acknowledge durability and then commit the next offset. A malformed version 1 record leaves the following purchase waiting at the unfinished position. |
| B / COLLABORATE · `test/day3/campaign-correction.test.ts` · C7/C8 | I can use isolated cases and the readiness, write and commit logs to explain what changed between RED and GREEN for campaign lengths 33 and 64. |
| B / HANDOFF/VERIFY · read-only Kafka and MongoDB snapshots · AC11/AC12 | I compare all original group and partition positions, confirm the existing integration documents by hash and return the P2 containers to their starting state. |
| C / UNDERSTAND · Version 1 compatibility and the pending P2-T02 scope · C4–C6 | I can explain how this compatibility correction preserves academy purchase evidence and why the ledger and reporting still wait for separate authorization. |

### Original independent learner exercise proposal · 10-minute estimate

Use the C01 test and fixture generator as references. In a scratch test
outside the tracked source, design a case with a valid 34-character
campaign ID and a second record with the same event identity but a
different amount. Give both records the correct purchase key. Use a new
isolated topic, group and database if you run it.

1. Write down the predicted HTTP result, worker readiness, MongoDB
   document count, broker end and committed next offset before running.
2. Identify the first source condition responsible for each result.
3. If you run the case, compare the prediction with the logs and explain
   one difference or confirm why the trace matches. Record your elapsed
   time and distinguish independent work from any help.

The owner later reviewed this scenario as a guided conceptual exercise.
See the acceptance below for the resulting evidence classification.

## P2-T02 activation review

The owner recorded **ACCEPT** for P2-T01-C01. Both Day 3 entry gates are
satisfied. The accepted T01 foundation retains its caveats. The tracker
has zero active tickets and P2-T02 remains pending. See the [owner
acceptance and learner classification](EVIDENCE.md#p2-t01-c01-owner-acceptance).

### Preflight proposal for separate authorization

| Current source and responsibility | First-person TryClaim in 100% CHEAT MODE |
| --- | --- |
| A / OWN · `scripts/preflight.sh:15–17` | I keep the work-in-progress limit of one. The old script requires `active_task_id === "P2-T01"` and treats every status other than `pending` as active. The reconciled tracker has `null` and an accepted foundation, so the hard-coded active ID would fail. |
| B / HANDOFF/VERIFY · `feature_list.json`, `scripts/preflight.sh` | I would count only top-level tickets with `status === "in_progress"`. I would accept zero with a null active ID or one whose ID matches the active ID, and reject mismatches or more than one active ticket. Accepted corrections stay nested under their parent. I would retain the existing runtime and Compose checks. |
| C / UNDERSTAND · `.github/workflows/p2-t01.yml:23` | I can see that the prepared workflow calls the same preflight. If that workflow were run on this tracker state, the legacy assertion would also stop it. A preflight result establishes eligibility, while the owner grants implementation authority. |

The proposed acceptance cases are zero active tickets, one matching
active ticket, more than one, and both forms of mismatch between the
pointer and the active set. The executable script and the workflow remain
as inspected. Verify the ticket-state change after separate authorization.

### Proposed P2-T02 purchase ledger and reporting scope

Implement the purchase-only slice of the ledger and deterministic
academy reporting after the owner authorizes activation. Use the existing
NestJS application, KafkaJS and MongoDB replica set. Keep the proposed
report restricted to authorized tenant and source scope. Use an on-demand
read over durable purchase effects for the local slice. Refunds, delayed
events, operational replay, and restart/redelivery recovery testing stay
in later authorized scope. The existing integration records establish
prior admission and processing positions. Coverage of already committed
purchases requires a separate migration decision before a report can
claim to include them.

| Proposed affected files and engineering ownership | First-person TryClaim in 100% CHEAT MODE |
| --- | --- |
| A / OWN · Existing `src/messaging/financial-pipeline.ts` and `src/app.module.ts`, proposed `src/ledger/purchase-ledger.ts` | I preserve the version 1 event contract and the Kafka purchase key. I key event receipts by tenant, source and event ID, and purchase effects by tenant, source and purchase ID. I use unique identities and an atomic MongoDB outcome so redelivery or concurrent processing cannot count a purchase twice. I advance the offset after the write or confirmed durable duplicate outcome. |
| A / OWN · Proposed `src/reporting/purchase-report.controller.ts` and `src/reporting/purchase-report.ts`; existing `src/config/settings.ts` and `src/app.module.ts` if needed for read authorization | I derive reporting authority from a credential with explicit read scope and reject cross-tenant access. I return deterministic USD purchase totals from committed effects using exact minor-unit arithmetic. I name the report as purchase revenue so an academy can distinguish it from future refund-adjusted net revenue. |
| B / COLLABORATE · Proposed `test/unit/purchase-ledger.test.ts`, `test/integration/purchase-ledger.test.ts` and `test/e2e/purchase-report.test.ts`; reuse current isolated fixtures | I check the ledger effect, report and offsets across ordinary delivery, retries and conflicts. I keep the existing admission and compatibility regressions in the verification run. |
| C / UNDERSTAND · `docs/architecture/decisions.md` and existing integration records | I can explain what the new ledger would cover, why the local report reads durable effects, and what evidence an older-purchase migration would need. |

Financial invariants for owner review. Keep event identity and purchase
identity distinct. Compare canonical immutable event data by event
identity and compare purchase business fields independently of the
delivery event ID when checking purchase identity. Preserve currency,
amount, campaign ID, routing and timestamp normalization. Preserve the
original effect on conflict, report the failed position and commit only
after a durable outcome. Treat duplicate delivery as success only when
its immutable content agrees. Enforce the logical purchase uniqueness
in MongoDB. Use exact arithmetic for totals that exceed a single
JavaScript safe integer.

| Proposed acceptance test and capability | First-person TryClaim in 100% CHEAT MODE |
| --- | --- |
| AC1 · C4/C5 · confirmed purchase | I admit and process a synthetic $100 purchase and show one durable purchase effect and an authorized USD report of 10,000 minor units. The report is deterministic over repeated reads and reflects durable purchases. |
| AC2 · C4 · duplicate purchase | I repeat the same event and submit the same purchase under a distinct event ID. I verify one effect, the same 10,000-minor-unit total and advancement after the confirmed duplicate outcomes. I exercise the uniqueness guarantee with concurrent attempts in an isolated database. |
| AC5 · C4/C7 · immutable conflict | I test two separate cases, reuse of an event ID with a different amount and reuse of a purchase ID with conflicting content under a fresh event ID. I preserve the original effect and report, and verify the failure and held offset. |
| AC10 · C1/C5 · reporting authority | I check missing and mismatched reporting credentials and confirm that one academy can read its own rows without seeing another academy's data. |
| AC11/AC12 · C2/C3/C7/C8 · local verification | I reproduce the Kafka and MongoDB path, rerun type checking, unit, live integration, end-to-end and the C01 compatibility cases, and record commands and limitations. Controlled duplicate submissions contribute to deduplication evidence. Full authorized replay, restart recovery and refund criteria retain their existing classifications. |

The owner review covers scope, the proposed ledger and report authorization
contract, and the separate preflight change. Earlier acceptance and passing
entry gates establish eligibility for review. P2-T02 remains pending.

## P2-T02 authorized design before implementation

The owner authorized the tracker correction and guided purchase-only
implementation on December 2, 2026. The verification matrix exercised the
top-level tracker independently of the Docker engine, and full preflight
then exercised the actual working tree and engine. P2-T02 is the sole
active ticket. The authorization covers local synthetic verification and
ends at independent learner handoff.

| Source and responsibility | First-person TryClaim in 100% CHEAT MODE |
| --- | --- |
| A / OWN · C1 and AC10 · `src/auth/`, `src/config/settings.ts`, `.env.example`, `src/app.module.ts` | I preserve the producer policy and issue separate optional local reporting credentials for the two academies. Each grants read access to exactly one academy and the payments source. If a caller supplies tenant or source assertions, I reject any mismatch and always query the credential scope. |
| A / OWN · C2–C4 and AC1/AC2/AC5/AC11 · `src/ledger/purchase-ledger.ts`, `src/messaging/financial-pipeline.ts` | I keep the existing receipt collection and its MongoDB unique `_id` for tenant, source and event ID. I create `confirmed_purchase_effects` with a unique `_id` for tenant, source and purchase ID. I keep the first event ID and Kafka position, and compare normalized timestamp, version/type, tenant, source, purchase, original campaign, amount and currency independently of delivery ID. I compare all canonical event fields for receipt reuse. |
| A / OWN · C3/C4/C7 and AC2/AC5/AC11 · `src/ledger/purchase-ledger.ts`, `src/messaging/financial-pipeline.ts` | I put the receipt and any new effect in one snapshot transaction with majority journaled commit. I use the driver's transaction and unknown-commit retry behavior and retry unique-key races in a fresh transaction to compare the winning data. I treat an identical purchase under a fresh event ID as a new receipt for one existing effect. I hold the Kafka offset on conflict or failed durability. |
| A / OWN · C5 and AC1/AC10 · `src/reporting/purchase-report.controller.ts`, `src/ledger/purchase-ledger.ts` | I read committed effects for the credential scope in a MongoDB snapshot and sum individually safe amounts as BigInt. I return the USD minor-unit total as a decimal string for both small and large totals. I name the endpoint for confirmed purchase revenue. |
| C / UNDERSTAND · C6 and AC7–AC9 · legacy receipt collection and `docs/RUNBOOK.md` | I keep older receipts intact. If a future delivery refers to a purchase with a receipt but no ledger effect, I hold its position for owner review. A scoped purchase lookup on receipt fields makes that boundary apply even to a fresh event ID. I leave historical migration and replay to later owner review. |
| B / COLLABORATE · C7 and AC5/AC11 · `test/e2e/`, `test/integration/`, `test/day3/`, `test/fixtures/` | I verify live offsets, first-write preservation, duplicate outcomes, a real transaction rejection and C01 coverage with independently named fixtures. I preserve the distinct campaign length checks and isolate compatibility cases from financial identity conflicts. |
| B / HANDOFF/VERIFY · C8 and AC12 · `PROGRESS.md`, `docs/EVIDENCE.md`, `docs/HANDOFF.md` | I record commands and observed results, separate AI time from learner effort, and leave learner debugging and failure defense for independent practice. I keep refund criteria AC3/AC4/AC6 and later recovery criteria AC7–AC9 open. |

## P2-T02 guided walkthrough

| Source and responsibility | First-person TryClaim in 100% CHEAT MODE |
| --- | --- |
| A / OWN · `parsePurchaseEvent`, `purchaseKey`, `eventKey` | I receive the $100 purchase with its version 1 event ID and purchase ID. I normalize the timestamp but preserve the campaign and amount. A payment publisher can generate a new event ID for the same purchase. I check the event ID for delivery integrity and the purchase ID for financial integrity. |
| A / OWN · `PurchaseLedger.persist` | I look up the immutable receipt, then the immutable effect, inside a transaction. A new purchase requires both writes. An unchanged event requires neither write. A new event ID for the same business fields adds only a receipt. A changed field causes a conflict before either record can be rewritten. |
| A / OWN · `FinancialPipeline.persistThenCommit` | I wait for MongoDB to confirm the transaction before I commit the next offset. If the driver retries an uncertain commit, the worker waits for its result. If a unique key race has a winner, I reread in a fresh transaction and compare the winner before declaring a duplicate. If a conflict or persistence error reaches the worker, I leave that position unfinished. |
| A / OWN · `ReportingGuard`, `PurchaseReportController`, `PurchaseLedger.confirmedTotal` | I authenticate the report with a read credential, check any requested scope against it, and query only its academy and source. I add each USD minor-unit amount using BigInt and serialize the result as a decimal string. An academy that confirmed one $100 purchase sees `"10000"`. |
| B / COLLABORATE · `test/integration/purchase-ledger.test.ts`, `test/e2e/purchase-report.test.ts` | I ask a reviewer to follow one receipt and one effect from HTTP to the committed Kafka position, then check both documents after a competing delivery. I can point to MongoDB rejecting the effect insert after it acknowledged the earlier transactional receipt insert, and to the empty collections after rollback. |
| C / UNDERSTAND · historical coverage and later recovery | I treat an old receipt without an effect as a coverage decision. I hold a matching delivery for review and preserve the earlier data. Published Kafka history and old receipts would need a separately authorized reconciliation plan. |
| B / HANDOFF/VERIFY · `docs/EVIDENCE.md`, `PROGRESS.md` | I can distinguish locally observed results from the open owner acceptance, production and independent-practice evidence. |

## Independent coding handoff (30 minutes)

The owner later authorized the coding portion as guided AI-assisted
work in 100% CHEAT MODE. The original assignment and estimate are
recorded below. Independent coding proficiency remains unassessed and
learner time was unreported. Start at the [separate debugging exercise](#separate-independent-debugging-exercise).

**Business requirement.** Academy finance needs the number of distinct
confirmed purchases alongside confirmed USD purchase revenue. Add a
`confirmedPurchaseCount` decimal string to the existing report. It should
reflect the same durable snapshot and academy/source scope as `amountMinor`.

**Affected files.** Trace the change through `src/ledger/purchase-ledger.ts`,
`src/messaging/financial-pipeline.ts`, and
`src/reporting/purchase-report.controller.ts`. Extend the report assertions in
`test/e2e/purchase-report.test.ts` and update the example in `docs/RUNBOOK.md`.

**Acceptance.** An empty authorized scope returns count `"0"`. The first
$100 purchase returns count `"1"`. Both identical redelivery and a fresh
delivery event ID for the same purchase keep count `"1"`. In the existing
two-academy case, academy A returns count `"2"` and academy B returns
count `"1"`. After the rejected conflict, both counts and both amounts
stay stable. Missing read authority and scope mismatches retain their
current status codes.

| Source and independent responsibility | First-person TryClaim |
| --- | --- |
| A / OWN · report contract and ledger read (20 minutes) | I evolve the report contract and prove that the new count describes purchase effects in the same read as revenue. |
| B / HANDOFF/VERIFY · isolated report test and runbook (10 minutes) | I run the checks, read the final response for each academy, and record the actual commands, results and elapsed time. |

From the project root with the existing Compose services available for
local verification, use the approved runtime and isolated fixtures.

```bash
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:e2e
```

| Source and responsibility | First-person TryClaim in 100% CHEAT MODE |
| --- | --- |
| A / OWN · `PurchaseLedger.confirmedTotal` | I count each confirmed purchase effect in the same snapshot where I add its revenue. When a new event ID refers to the same purchase, the extra receipt leaves both values unchanged. |
| B / COLLABORATE · `test/e2e/purchase-report.test.ts` | I verify that academy A sees `"9007199254750991"` and `"2"`, and academy B sees `"20000"` and `"1"`, before and after the rejected purchase conflict. |
| C / UNDERSTAND · historical coverage and ambiguous commits | I can explain the scope of the confirmed purchase report and distinguish database durability from Kafka's recorded position. |
| B / HANDOFF/VERIFY · debugging and failure defense below | I use the isolated exercise evidence to perform and record my own debugging and failure defense. |

### Separate independent debugging exercise

Use the isolated report test logs. Trace a same-purchase delivery with a
fresh event ID across the receipt, purchase effect, report and committed
position. Record the identifiers and expected counts at each step. If the
count comes out as two, locate the read that counted the extra receipt and
demonstrate the correction with the report fixture. Record your debugging
time separately.

### Separate catastrophic failure defense

Suppose MongoDB loses the commit response after the worker sends the
transaction commit and before Kafka advances. Explain what can already be
durable, how the commit retry and immutable identities constrain the outcome,
and what the worker must do if the outcome stays uncertain. Use MongoDB
documents, worker diagnostics and Kafka group positions to distinguish an
unfinished offset from a committed one. Keep the defense to reasoning and
read-only inspection of isolated evidence. A live ambiguous-commit failure
injection and an operational replay require separate authorization.

## Day 3 closeout and owner review

The owner accepted the bounded purchase ledger and deterministic reporting
with caveats. Both Day 3 entry gates remain satisfied and P2-T01-C01
remains accepted. The tracker is idle. The learner diagnostic is complete
as guided hands-on read-only diagnosis. The ambiguous-commit defense is
complete as guided conceptual review. Independent coding and debugging
proficiency remain unassessed, and learner elapsed time was unreported.
The earlier exercise instructions record the original assignment.
[Owner acceptance and diagnostic verification](EVIDENCE.md#p2-t02-owner-acceptance-and-day-3-closeout)

| Source and responsibility | First-person TryClaim |
| --- | --- |
| A / OWN · `src/ledger/purchase-ledger.ts`, `src/reporting/purchase-report.controller.ts` · C4/C5 | I can show finance one durable effect per confirmed purchase and both report values from the same authorized snapshot. I describe the coverage as purchases recorded by this ledger. |
| B / COLLABORATE · retained `e2e.log` and Kafka snapshot · C3/C7, AC5/AC11 | I read 5 as the next position, locate the conflicting purchase at that offset and show that offset 6 also remains unfinished. I can separate that observed conflict from the conceptual ambiguous-commit defense. |
| C / UNDERSTAND · historical coverage and operational recovery · C6 | I carry the migration decision, ambiguous commits, restart redelivery, replay and delayed refunds into the appropriate owner review. |
| B / HANDOFF/VERIFY · tracker, evidence and publication review · C8, AC12 | I keep P2-T03 pending, distinguish local evidence from future CI and production observations, and review the files proposed for GitHub before publication. |

### Proposed Day 4 entry checkpoint

1. Confirm the owner-reviewed Day 3 source and caveats against the local
   baseline, including the accepted C01 path and the verified scoped
   purchase report. Confirm the tracker is idle before requesting a
   Day 4 implementation decision.
2. Propose an isolated P2-T03 verification plan for AC7 interruption after
   durable persistence and before Kafka commit, AC9 delayed refunds, and
   AC10 tenant boundaries. Include the refund prerequisites and identify
   which refund, replay and historical migration decisions require owner
   scope review. This is an entry proposal. P2-T03 stays pending.
3. Review the GitHub publication candidate against local `origin/main`
   at `7195fbb69eea244d031c6cf9ed9066fcf04dd902`. The candidate includes
   the accepted C01 correction, the bounded P2-T02 source and tests, and
   their tracker and documentation. Keep credentials and ignored runtime
   logs local, retain approved architecture bytes, and describe the
   remaining assets and remote CI as outstanding. Confirm the file set,
   destination and any commit, push or CI authorization with the owner
   at the publication checkpoint.

## Day 4 guided TryClaim walkthrough

100% CHEAT MODE is AI-assisted guided implementation. Learning priority
A covers independent mastery, B covers working fluency, and C covers context.
Each source row identifies a separate engineering responsibility.

| Source, mastery priority and responsibility | First-person customer reasoning |
| --- | --- |
| A · OWN · `FinancialPipeline.persistThenCommit`, `test/e2e/natural-redelivery.test.ts` · AC7 | I let Kafka advance only after the academy's purchase is durable. If the worker disappears before that acknowledgment, I can resume the same group and count the original purchase once. I read the group position and original database records with independent clients. |
| A · OWN · `parseFinancialEvent`, `EventsController.admit`, `PurchaseLedger.persist` · C1/C2/C4 | I use the reporting provider's confirmed event shape and the producer credential to identify who can submit it. I distinguish delivery retries from a second refund or a conflicting refund identity and retain the first durable evidence. |
| A · OWN · `PurchaseLedger.resolveRefund`, `finishRefund` · C4/C6 · AC4–AC6/AC9 | I reserve the refunded amount against the shared purchase balance with a conditional MongoDB update. I store the resulting amount, immutable effect and case decision together. Two distinct $60 refunds competing over a $100 purchase leave one $60 effect. |
| B · COLLABORATE · `PurchaseLedger.reconcileDue`, `FinancialPipeline.scheduleRefundPass` · C6/C7 | I leave a refund open when its purchase has yet to arrive. I keep the case's age and source position, revisit due work in bounded batches, and surface historical coverage for review. |
| A · OWN · `PurchaseLedger.netRevenue`, `PurchaseReportController.assertScope` · C1/C5 · AC3/AC10 | I show each academy its own gross, applied refunds and exact net from one snapshot. I surface local coverage and open obligations alongside the amounts. |
| C · UNDERSTAND · [production architecture](architecture/architecture.md) · C3/C6/C7 | I distinguish the recovery behavior I can reproduce on one broker and one database member from production resilience, historical migration and administrative replay. |
| B · HANDOFF/VERIFY · `test/integration/refund-ledger.test.ts`, `test/e2e/refund-reconciliation.test.ts`, [Day 4 evidence](EVIDENCE.md#p2-t03-day-4-authorization-and-change-boundaries) · C8/AC12 | I check the cap with separate clients and verify the Kafka positions, immutable effects and HTTP response. I hand off practice and operational checks with concrete evidence. |

## Day 4 learner handoff

### Independent coding · 30 minutes

Add `appliedRefundCount` to the net revenue response as an exact decimal
string. Count each distinct applied refund effect visible in the same
tenant/source snapshot as gross and net. Keep every existing field and its
meaning. Preserve the confirmed purchase report.

- **5 minutes · trace.** Start at `PurchaseReportController.netRevenue` and
  `FinancialPipeline.netRevenue`. Identify where the controller forwards the
  totals, then find the refund effects cursor and snapshot session in
  `PurchaseLedger.netRevenue` in `src/ledger/purchase-ledger.ts`.
- **15 minutes · code.** Extend `NetRevenueTotals` and
  `PurchaseLedger.netRevenue`. Add a RED assertion to the `reportBody` helper
  and checkpoints in `test/e2e/refund-reconciliation.test.ts`. The controller
  spreads the totals, so inspect its response before deciding whether it
  needs an edit. Guided hint: compare the BigInt count beside the gross amount
  in `PurchaseLedger.confirmedTotal`.
- **10 minutes · verify.** Academy A should return `"0"` while its $30 refund
  is pending and `"1"` after it applies against its $100 purchase. Identical
  and fresh-ID duplicates preserve `"1"`. A coverage-review case and a
  rejected over-cap refund contribute zero. Academy B's count remains `"0"`.
  Gross, applied amount and net remain `"10000"`, `"3000"` and `"7000"`
  at the first settled A checkpoint. Use the runbook to start and restore
  local infrastructure and run these commands.

```bash
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
npm run preflight
npm run typecheck
npm run build
node --test dist/test/e2e/refund-reconciliation.test.js dist/test/integration/refund-ledger.test.js
npm run test:unit
```

Record the failing assertion before your change, the passing output after
it and your actual elapsed time. This assignment is reserved for the learner.

### Independent debugging · held Kafka position

In the isolated refund end-to-end test, reproduce the final conflict and
capture the worker reason, partition, committed next position and broker end.
Explain why next 7 and end 8 place the conflicting event at offset 7.
Compare the first case's canonical amount and provenance to the conflict
and show how the report and receipt count stayed stable. Work with the
isolated fixture and preserve the original broker state.

### Catastrophic failure defense · uncertain financial outcome

Walk through an on-call report of a worker losing the MongoDB commit response
during refund processing. Describe what majority-committed receipt, case,
refund effect and purchase state would establish, and what an unknown
response leaves open. Explain how an independent observer and the committed
Kafka position would narrow the diagnosis. Distinguish this tabletop
exercise from the AC7 test, where the original transaction was already known
durable. Keep provider payment outcomes and administrative recovery as separate
owner decisions.

AI assistance covers the guided work and evidence. Independent coding,
debugging and failure defense remain for the learner. Learner time is
unreported for Day 4.

## Applied refund count exercise checkpoint

The 30-minute coding assignment above was completed as guided AI-assisted
work in 100% CHEAT MODE. Independent coding proficiency remains unassessed.
The independent debugging and catastrophic failure defense exercises remain
open. The commands below are for the learner or a separately authorized
diagnostic review.

| Source, mastery priority and responsibility | First-person customer reasoning |
| --- | --- |
| A · OWN · `PurchaseLedger.netRevenue` | I increment a BigInt once per immutable applied effect inside the same cursor that adds its value. The pending case and retry receipts can coexist while the count remains tied to the financial effect. |
| B · HANDOFF/VERIFY · refund report tests and Kafka evidence | I check that the report remains exact through retries and rejected cases, and I distinguish a held processing position from a changed group listing. |

### Independent debugging · refund conflict at offset 7

Use the isolated GREEN fixture from the current exercise. Extract the
topic and group IDs from the retained output, and identify the logged
immutable refund conflict and its final processing position.

```bash
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
evidence=.runtime/day4/applied-count
rg -n 'Conflicting immutable refund identity|Refund reconciliation evidence' "$evidence/green-regression.log"
read -r topic group <<<"$(node -e '
  const line = require("node:fs").readFileSync(process.argv[1], "utf8").split("\n")
    .find(line => line.startsWith("Refund reconciliation evidence "));
  const { topic, group } = JSON.parse(line.slice("Refund reconciliation evidence ".length));
  console.log(topic, group);
' "$evidence/green-regression.log")"
```

For an authorized live diagnostic, use the existing services and restore
their initial state after reading. The KafkaJS admin client reads both
positions. The single-record fetch disables automatic commits.

```bash
docker compose ps -a
docker compose start kafka
for attempt in {1..10}; do
  if docker compose exec -T kafka /opt/kafka/bin/kafka-broker-api-versions.sh \
    --bootstrap-server kafka:9092 --command-config /dev/stdin <<<'request.timeout.ms=3000
default.api.timeout.ms=5000' >/dev/null 2>&1; then break; fi
  sleep 2
done
node - "$topic" "$group" <<'NODE'
const { Kafka } = require('kafkajs');
const [topic, groupId] = process.argv.slice(2);
const admin = new Kafka({ brokers: ['127.0.0.1:19092'], requestTimeout: 4000 }).admin();
(async () => {
  await admin.connect();
  const [commits] = await admin.fetchOffsets({ groupId, topics: [topic] });
  const [position] = await admin.fetchTopicOffsets(topic);
  console.log({ topic, groupId, committedNext: commits.partitions[0].offset, brokerEnd: position.high });
})().finally(() => admin.disconnect()).catch(error => { console.error(error); process.exitCode = 1; });
NODE
docker compose exec -T kafka /opt/kafka/bin/kafka-console-consumer.sh \
  --bootstrap-server kafka:9092 --topic "$topic" --partition 0 --offset 7 \
  --max-messages 1 --timeout-ms 5000 --consumer-property enable.auto.commit=false
docker compose stop kafka
docker compose ps -a
```

Compare the event at offset 7 with the originally applied $30 refund in
`test/e2e/refund-reconciliation.test.ts`. Explain why committed next 7
leaves offset 7 unfinished, and identify the assertions preserving receipts,
the original refund effect and the report.

### Separate diagnostic review · prior group cleanup and retained records

Start with the original Day 4 files, outside the `applied-count` directory.
These commands show the earlier stopped scan and separate missing group
metadata from any difference in recorded committed offsets.

```bash
rg -n '^COVERAGE ' .runtime/day4/kafka-before.log .runtime/day4/kafka-after.log
rg -n 'Loaded classic group .* with 0 members|tombstone records while cleaning up group metadata' \
  .runtime/day4/kafka-container.log
python3 - <<'PY'
import json
from pathlib import Path

def first_snapshot(path):
    line = next(line for line in Path(path).read_text().splitlines() if line.startswith('BEFORE '))
    return json.loads(line[7:])

before = first_snapshot('.runtime/day4/kafka-before.log')
after = first_snapshot('.runtime/day4/kafka-after.log')
missing = sorted(set(before['groups']) - set(after['groups']))
print('Missing group metadata:', {group: before['commits'].get(group, []) for group in missing})
print('Changed committed offsets:', [group for group, commits in before['commits'].items()
      if after['commits'].get(group, []) != commits])
print('Changed topic positions:', [topic for topic, positions in before['positions'].items()
      if after['positions'].get(topic) != positions])
PY
```

To compare the earlier retained-record summaries, capture a fresh read-only
scan only under separate authorization. Keep the old failing output.
Use a new path and omit the optional baseline argument so the fresh scan records
partition summaries. Compare original positions and record summaries
independently of the earlier group inventory failure. The earlier summaries
contain selected record fields, so a match has that limited scope.

```bash
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
mkdir -p .runtime/day4/diagnostic-review
docker compose ps -a
docker compose start kafka
for attempt in {1..10}; do
  if docker compose exec -T kafka /opt/kafka/bin/kafka-broker-api-versions.sh \
    --bootstrap-server kafka:9092 --command-config /dev/stdin <<<'request.timeout.ms=3000
default.api.timeout.ms=5000' >/dev/null 2>&1; then break; fi
  sleep 2
done
node .runtime/day3/retained-scan.cjs > .runtime/day4/diagnostic-review/kafka-fresh.log
docker compose stop kafka
docker compose ps -a
python3 - <<'PY'
import json
from pathlib import Path

def partitions(path):
    lines = Path(path).read_text().splitlines()
    coverage = json.loads(next(line[9:] for line in lines if line.startswith('COVERAGE ')))
    assert not coverage['incomplete'], path
    result = {}
    for line in lines:
        if line.startswith('PARTITION '):
            entry = json.loads(line[10:])
            for record in entry['records']:
                record.pop('statusByGroup')
            result[(entry['topic'], entry['partition'])] = entry
    return result

before = partitions('.runtime/day4/kafka-before.log')
fresh = partitions('.runtime/day4/diagnostic-review/kafka-fresh.log')
changed = [key for key, entry in before.items() if fresh.get(key) != entry]
print('Changed or missing original partition summaries:', changed)
assert not changed
PY
```

The catastrophic failure defense remains the earlier tabletop exercise.
Use it to identify what independently observed majority-committed state
and Kafka position could establish after an uncertain commit response.

## P2-T03 final engineering acceptance review

The learner's fixture `3de5896bfab4` output matched the retained conflict
and first settled net revenue evidence. Guided hands-on debugging is complete.
The ambiguous MongoDB commit response defense is recorded as guided conceptual
learning. Independent proficiency remains unassessed and learner time is
unreported.

| Source, mastery priority and responsibility | First-person customer reasoning |
| --- | --- |
| A · OWN · refund reconciliation e2e, fixture `3de5896bfab4` | I tie the original $30 effect to offset 0 and explain why committed next 7 and broker end 8 leave the conflicting delivery unfinished. |
| B · COLLABORATE · Kafka inventories, scanner and coordinator log | I keep group metadata drift separate from committed offsets and financial record summaries. I can explain why the observed cleanup counts support the attribution and where that evidence stops. |
| C · UNDERSTAND · ambiguous commit defense | I can distinguish the evidence needed for a refund with a lost commit response from the known durable transaction exercised in AC7. |
| B · HANDOFF/VERIFY · final diagnostic evidence | I present the bounded local results and remaining caveats to the owner for the acceptance decision. |

Engineering recommends **ACCEPT WITH CAVEATS** for bounded local P2-T03.
The fresh scan verified the historical record summaries and partition
boundaries. The earlier seven-group inventory failure remains recorded
separately. The [final diagnostic evidence](EVIDENCE.md#p2-t03-final-diagnostic-investigation)
records the limits, harness recommendation and open criteria. Owner
acceptance remains open and P2-T04 remains pending.

## Day 4 publication candidate and proposed Day 5 entry

The owner accepted bounded local P2-T03 **WITH CAVEATS**. The tracker is idle.
The candidate targets GitHub `main` with expected published parent
`41a0b460f7fdd202dc2c1e14f70bbebbc5673ce7`. The local HEAD and remote-tracking
reference match that revision. Publication requires a separate owner decision.
The local review patch and exact file hashes are under
`.runtime/day4/closeout` as `publication-candidate.patch` and
`publication-candidate.sha256`.

| Candidate area | Files for owner review |
| --- | --- |
| Admission | `src/events/event-envelope.ts`, `src/events/financial-event.ts`, `src/events/purchase-event.ts`, `src/events/events.controller.ts` |
| Ledger, Kafka pipeline and reporting | `src/ledger/purchase-ledger.ts`, `src/ledger/refund-case.ts`, `src/messaging/financial-pipeline.ts`, `src/reporting/purchase-report.controller.ts` |
| Automated checks and fixtures | `test/e2e/natural-redelivery.test.ts`, `test/e2e/refund-reconciliation.test.ts`, `test/fixtures/recovery-worker.ts`, `test/fixtures/refund.ts`, `test/integration/refund-ledger.test.ts`, `test/unit/refund-event.test.ts` |
| Tracker and documentation | `feature_list.json`, `AGENTS.md`, `README.md`, `PROGRESS.md`, `docs/EVIDENCE.md`, `docs/HANDOFF.md`, `docs/RUNBOOK.md`, `docs/architecture/architecture.md` |

Keep synthetic credentials, local logs, diagnostic snapshots and build
output in ignored paths. The approved architecture asset, Compose file,
lockfile and manual-only workflow remain byte-exact. The workflow
currently runs unit, integration and e2e checks. The retained C01 suite
ran separately. The [owner acceptance evidence](EVIDENCE.md#p2-t03-owner-acceptance-and-day-4-closeout)
provides the local evidence and publication caveats.

| Source, mastery priority and engineering responsibility | First-person customer reasoning |
| --- | --- |
| A · OWN · finance ledger, scoped routes and report tests · C1/C4/C5 | I trace each scoped purchase and refund to the immutable effect used by reporting. I can explain the cumulative cap and the exact amount and count from the same snapshot. |
| B · COLLABORATE · Kafka pipeline, diagnostics and security evidence · C2/C3/C6/C7 | I keep verified natural redelivery and original broker positions distinct from replay and an ambiguous commit response. I carry the group metadata caveat and harness improvement into review. |
| C · UNDERSTAND · architecture and capacity model · C3/C8 | I explain which checks ran locally, what the single failure domain establishes, and which original portfolio assets and production evidence remain open. |
| B · HANDOFF/VERIFY · tracker, workflow, evidence and review patch · C8/AC12 | I review the candidate against its exact parent and preserve the 59-case regression, missing-group evidence and guided practice classifications. I seek owner approval for publication and later activation. |

### Proposed Day 5 entry checkpoint · P2-T04 pending

1. Review the local candidate and expected parent with the owner. Before
   any separately approved publication, confirm the actual GitHub parent,
   exact file set and intended destination.
2. Confirm the approved baseline for Day 5, idle tracker, stopped local
   infrastructure and retained Day 4 evidence. Run the pinned
   preflight before any proposed activation.
3. Propose a bounded regression, CI, portfolio and handoff plan for
   C1–C8 and AC1–AC12. Review the manual workflow's coverage, including
   the separate C01 suite. Identify evidence needed for the full image
   security review, existing development advisories and original
   architecture assets. Keep independent learner validation and the
   during-scan harness improvement visible as separate open work.
4. Request owner scope and activation authority before P2-T04 moves.
   Publication, remote CI and harness implementation each require
   their applicable authorization.

## P2-T04 engineering and learner handoff

At the local engineering checkpoint, the owner authorized P2-T04
implementation in **100% CHEAT MODE**. Independent proficiency remains
unassessed. See the
[Day 5 evidence and acceptance matrix](EVIDENCE.md#day-5--p2-t04-local-engineering-evidence).

| Source, learning priority and responsibility | First-person customer reasoning |
| --- | --- |
| A · OWN · `src/auth/producer.guard.ts`, `src/events/events.controller.ts`, `src/ledger/purchase-ledger.ts` | I authenticate the provider and derive academy and source before admitting an event. I can show why each scoped identity contributes at most one immutable effect and where MongoDB enforces the cumulative refund cap across competing writes. |
| A · OWN · `src/reporting/purchase-report.controller.ts` and `PurchaseLedger` | I read exact USD minor units and counts in the academy's authorized scope. My $100 purchase and $30 applied refund yield $70. I keep pending and historical coverage cases visible without treating them as applied refunds. |
| B · COLLABORATE · `src/messaging/financial-pipeline.ts`, `test/e2e/natural-redelivery.test.ts` | I match the durable write to its original partition and offset. I call offset N + 1 the next position after record N. I distinguish an acknowledged admission, a durable outcome and a confirmed commit. |
| B · HANDOFF/VERIFY · `scripts/retained-kafka.cjs` and the focused tests | I independently check group inventory, processing offsets, partition boundaries and record digests before calling the local regression safe. I stop and retain evidence when a bound or missing observation prevents a conclusion. |
| C · UNDERSTAND · [architecture and capacity model](architecture/architecture.md) | I explain the failure domain and local trust assumptions before discussing the designed AWS, Kubernetes and Argo CD deployment. I treat the campaign and allocation numbers as discovery targets. |

### Independent validation · 30 minutes reserved

1. **0–5 minutes.** Record starting revision, worktree state and pinned
   versions. Locate the normal admission, persistence and reporting entry
   points. State what success should look like before running a test.
2. **5–15 minutes.** Run the focused harness tests from the runbook. Choose
   the empty-group disappearance and one incomplete-scan case. Explain the
   independent verdicts in your own words, including the overall exit
   outcome and whether the financial records can be compared.
3. **15–25 minutes.** Trace the purchase-to-refund path through the scoped
   guard, ledger write, manual commit and net report. Using existing AC7
   logs or the isolated AC7 test, cite one durable write, its offset, the
   committed-next position and the observed report. If you start Compose,
   stop it afterward and confirm the original volumes are retained.
4. **25–30 minutes.** Submit commands, elapsed time, observations, one
   remaining uncertainty and the source lines that support the result.
   Mark any assistance separately. Only the learner records completion.

### Independent debugging · 15 minutes reserved

A comparison exits 1. The group inventories differ, the committed-offset
comparison reports a missing observation, and one closing Fetch returned
empty before its expected high boundary. Explain which evidence you would
collect first using only ignored file copies and read-only commands. Trace
the separate failures to their code paths. Propose a distinguishing check
for scheduled group cleanup versus a failed group observation. Record which
claims remain unknown and which recovery actions require authorization.

### Staff-level catastrophic failure defense · 15 minutes reserved

Tabletop only. Following a region failure, the restored Kafka cluster and
MongoDB snapshot have different recovery points. A refund transaction may
have committed just before the worker lost the response. Some groups have
offsets ahead of the restored ledger. State which traffic you hold, which
evidence you preserve and how you scope impact by tenant and partition.
Specify independently observed evidence for receipts, refund cases, effects,
cumulative state, Kafka positions and report freshness. Explain how you
would make a go/no-go decision for recovery, escalate to the respective data
owners and prove consistency before restoring traffic. Keep administrative
replay and fault injection outside this exercise.

### Remote CI and owner decision · 10 minutes reserved for final acceptance

After separate publication approval, review the exact tracked diff and the
new published ref. With separate authorization, manually run
`.github/workflows/p2-t01.yml` once against that reviewed ref on the standard
GitHub-hosted Ubuntu 24.04 x64 runner. Check runtime versions, npm runtime
audit, each of the 59 existing cases, the focused tests, the pinned services
and the shutdown step. Record the run URL, SHA, runner version, duration and
result. The workflow runs only synthetic fixtures on the ephemeral runner.

Keep the 15-minute job timeout for the first observed run. Cold image pulls,
registry availability, dependency installation and the live suites all
share that budget. The workflow attempts shutdown with `always()`; a hard
runner timeout can prevent it from executing. GitHub repository metadata
identified this repository as public during Day 5. Standard hosted minutes
for public repositories are free under GitHub's current billing rules.
[Runner image](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md)
[GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)

Final owner acceptance remains open. Review the local evidence and
the learner's submitted work, observe authorized remote CI or explicitly
accept its blocker, and record the disposition of development advisories,
image review, historical gaps and missing original assets. Carry unresolved
production and administrative replay criteria forward with their evidence
classification. Reserve 70 minutes across validation, debugging, failure
defense and final acceptance. Record publication effort separately.

### Guided learner checkpoint

The owner supplied the learner's pinned preflight and 12/12 focused result.
Guided hands-on verification is complete. The source walkthrough,
incomplete-evidence diagnosis and regional recovery tabletop were guided
conceptual learning. The independent financial trace and proficiency
assessment remain open. Learner elapsed time is unreported. See the
[candidate evidence](EVIDENCE.md#day-5-publication-candidate).

## Final portfolio handoff

The owner accepted all five planned project days with the bounded P2
portfolio caveats. P2-T04 is accepted with caveats and the tracker is idle.
The verified implementation baseline is
`d144da7be51810b958b3383e02f9dabbb6f2b90d`. Owner acceptance is recorded
in its documentation-only successor.

| Source and engineering responsibility | First-person customer reasoning |
| --- | --- |
| A · OWN · intake guards, ledger and reporting | I can trace a scoped synthetic purchase or refund from broker acknowledgment to its immutable effect, then explain the exact authorized report and the cumulative refund cap. |
| B · COLLABORATE · worker, recovery and verification | I can distinguish broker admission, durable persistence and committed next position. I preserve the Day 4 group inventory caveat when discussing record and offset checks. |
| C · UNDERSTAND · production design and discovery targets | I can explain the local trust boundary and which AWS, Kubernetes, Argo CD, availability and capacity responsibilities still require production evidence. |
| B · HANDOFF/VERIFY · runbook, accepted evidence and hosted CI | I can reproduce the isolated checks, map the observed CI run to the tested implementation, and see which responsibilities remain deferred. |

See the [runbook](RUNBOOK.md) for reproduction, the
[owner decision and caveats](EVIDENCE.md#final-p2-owner-acceptance) for the
verification boundary, and the [hosted workflow](https://github.com/CEAG0712/revenue-learning-analytics/actions/runs/47369634043)
for independently observed CI. The business examples used synthetic fixtures.
AI-assisted hands-on verification, the source walkthrough, incomplete-evidence
debugging and the regional recovery tabletop were guided. Independent
financial tracing and proficiency remain unassessed.
