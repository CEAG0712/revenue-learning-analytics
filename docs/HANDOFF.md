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

Both checks are PLANNED and pending. The existing tracker and preflight
still reflect the T01 verification snapshot. The documentation records the
owner closeout and the tracker/verify transition remains for an authorized
Day 3 handoff. P2-T02, P2-T03 and P2-T04 remain pending.
