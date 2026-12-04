# P2 Revenue & Learning Analytics

The business targets are 200 active campaigns per day and $300,000 in annual
advertising allocation improvement. Both are targets. The capacity model is
modeled, and local tests cannot establish production scale or business impact.

The owner accepted P2-T01 with caveats and accepted its P2-T01-C01
compatibility correction. Both Day 3 entry gates are satisfied. The owner
accepted P2-T02 with caveats for the bounded purchase ledger and deterministic
reporting. The owner accepted P2-T03 with caveats for bounded local recovery,
refund processing and scoped reporting. The owner accepted P2-T04 and the
bounded five-day P2 portfolio with caveats. The tracker is idle.
See [the tracker](feature_list.json), [progress](PROGRESS.md),
[decisions](docs/architecture/decisions.md) and [evidence](docs/EVIDENCE.md).
Preflight checks the top-level active ticket set and its tracker pointer.
The owner grants implementation authority.
Keep at most one active ticket. Review source, commands and evidence before proposing
acceptance. Ask for owner authorization before activating another ticket,
committing, publishing, running remote CI, spending or deploying.

## Capabilities and acceptance

| Capability | Project acceptance |
| --- | --- |
| C1 Intake and authority | AC10 Reject unauthorized cross-tenant admission and reporting. |
| C2 Durable admission | AC11 Reproduce real local Kafka and MongoDB integration. |
| C3 Capacity and processing ownership | AC7 Recover from interruption after persistence and before commit. AC11 Verify actual processing position. |
| C4 Financial execution | AC1 Count the confirmed $100 purchase. AC2 Suppress purchase duplicates. AC3 Report $70 after the $30 refund. AC4 Suppress duplicate refunds. AC5 Reject or quarantine conflicting identities. AC6 Enforce the cumulative refund limit. |
| C5 Reporting and freshness | AC1, AC3 and AC10 require deterministic, authorized reporting. |
| C6 Replay, delayed-event recovery and reconciliation | AC7 Recover by redelivery. AC8 Preserve totals during authorized replay. AC9 Persist delayed refunds for reconciliation. |
| C7 Observability and diagnosis | AC7, AC9 and AC11 require inspectable outcomes and useful diagnostics. |
| C8 Outcome and audit | AC12 Record actual regression, observed continuous integration (CI), documentation and independent practice, or record blockers. |

## Engineering and security boundaries

Use one modular TypeScript and NestJS application with KafkaJS and the native
MongoDB driver. Use the approved pinned runtime and lockfile. Kafka and MongoDB
are isolated Compose services with loopback host ports. Use synthetic data and
local credentials. The production target includes Kubernetes, Argo CD and Amazon
Web Services (AWS). It requires production identity, encrypted transport,
resilience and operational controls. See the architecture evidence before making claims.

Authenticate first. Derive tenant and source authority from the credential.
Validate versioned input, explicit currency and safe integer minor units.
Event, purchase and refund identities use tenant and source plus their respective
identifier. Partition by tenant, source and purchase. Compare canonical immutable
payloads to distinguish identical retries from conflicts. Preserve accepted
financial effects across redelivery, even with a new delivery identifier.
Use the shared conditional atomic update to enforce cumulative refunds.
Commit only after the required durable outcome. Preserve unresolved refunds
durably for reconciliation. Do not infer database exclusivity from Kafka assignment.
T01 persists an integration record. T02 and T03 own the financial ledger,
reporting and recovery behavior.

Before a bounded change, record the customer responsibility, C1–C8 mapping,
affected files, invariants, change, verification and authorization boundary.
Use straightforward TypeScript, validated boundaries and focused adapters.
Never publish credentials. Review generated code and verify through normal entry points.
See [the runbook](docs/RUNBOOK.md) for startup, checks and shutdown.

Record capability, acceptance criterion, source, Git baseline, commands, environment,
results, limitations, residual risk and next eligible action. Keep the approved
portfolio artifacts byte-exact and describe simulated, designed and verified
behavior accurately. Update progress, tracker, evidence and handoff at checkpoints.

Use a two-column TryClaim explanation with source on the left and first-person
customer reasoning on the right. A/B/C learning priorities are separate from
OWN, COLLABORATE, UNDERSTAND and HANDOFF/VERIFY responsibilities. Use full teaching
support during guided work. Attribute AI assistance separately and pause for the
learner's validation and debugging exercises. Only the learner can complete them.
