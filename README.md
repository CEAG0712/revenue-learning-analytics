# P2 Revenue & Learning Analytics

A local financial event pipeline for academy campaign analytics. It admits
credential-scoped purchases and refunds through Kafka, persists immutable
financial effects in MongoDB, and reports exact gross and net revenue in USD
minor units. Synthetic fixtures demonstrate a $100 purchase, a $30 refund and
a $70 net report. The owner accepted the bounded five-day project **with
caveats**.

## Verified capabilities

- Scoped admission and reporting reject unauthorized cross-tenant requests.
- Repeated purchases and refunds preserve one financial effect. Conflicting
  identities are rejected, and concurrent refunds obey an atomic cumulative cap.
- Delayed refunds persist for reconciliation. After a known durable write,
  natural Kafka redelivery preserves the financial result.
- Local before-and-after checks verified original record fingerprints, partition
  boundaries, committed offsets and MongoDB document fingerprints.

## Reproduce locally

Use Docker Engine with Compose, then install the project-pinned runtime from
the repository root. The live checks create isolated synthetic fixtures.

```bash
bash scripts/install-node.sh
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
npm run preflight
npm ci --strict-peer-deps --ignore-scripts --no-fund --no-audit
npm run typecheck
npm run build
npm run test:unit
node --test test/verification/retained-kafka.test.cjs
bash scripts/infra.sh up
npm run test:integration
npm run test:e2e
node --test dist/test/day3/campaign-correction.test.js
bash scripts/infra.sh stop
```

The tested implementation at
`d144da7be51810b958b3383e02f9dabbb6f2b90d` passed all 71 local and hosted
checks. The acceptance successor records the decision and inherits that
implementation evidence. See the [runbook](docs/RUNBOOK.md),
[acceptance matrix](docs/EVIDENCE.md#capability-and-acceptance-evidence-matrix),
[engineering handoff](docs/HANDOFF.md#final-portfolio-handoff), and
[successful hosted CI](https://github.com/CEAG0712/revenue-learning-analytics/actions/runs/47369634043).

## Designed production architecture

![P2 Revenue and Learning Analytics Architecture](docs/architecture/application-architecture.svg)

Kubernetes, Argo CD and AWS deployment are designed. Production capacity,
availability, resilience and business impact remain unverified. The 200
active campaigns per day and $300,000 annual advertising allocation
improvement remain discovery targets. The local environment uses plaintext
Kafka and unauthenticated MongoDB. Administrative replay, historical ledger
migration and durable conflict quarantine are deferred. See the
[architecture record](docs/architecture/architecture.md) and [known limitations](docs/EVIDENCE.md#remaining-caveats).
