# P2 Revenue & Learning Analytics

Financial event ingestion for academy campaign analytics. The original targets
are 200 active daily campaigns and $300,000 in potential annual advertising
allocation improvement. See the [capacity model](docs/architecture/capacity-model.md).

## Production-Target Architecture

![P2 Revenue and Learning Analytics Architecture](docs/architecture/application-architecture.svg)

The diagram shows the designed production system. Follow the
[architecture record](docs/architecture/architecture.md) for the local boundary
and source assets, and [progress](PROGRESS.md) for the current implementation.

## Local verification

Use the [runbook](docs/RUNBOOK.md) to install the pinned runtime, start isolated
services and verify authenticated purchase and refund admission and reporting. The
application listens on loopback at port 3000. The synthetic purchase fixture carries 10,000 US
dollar minor units. The local worker records the event and its Kafka position
in MongoDB. The owner accepted this foundation with caveats and accepted the
historical compatibility correction. The owner accepted P2-T02 with caveats
for one durable financial effect per confirmed purchase, credential-scoped
USD purchase revenue and the distinct purchase count. The
[runbook](docs/RUNBOOK.md#confirmed-purchase-revenue) describes the response
and historical coverage boundary. The owner accepted Day 4 with caveats for
[net revenue](docs/RUNBOOK.md#refunds-and-net-revenue), durable refund
reconciliation and verified natural redelivery. See the
[Day 4 closeout](PROGRESS.md#day-4-owner-acceptance-and-closeout).

The payment provider submits a confirmed purchase or refund with a scoped
credential. Kafka acknowledgment admits the event. A worker records the
financial outcome in MongoDB before committing its next position. The
academy reads exact scoped totals from one database snapshot, including
applied refunds and unresolved cases. The operational checks and Day 5
learner handoff are in the [runbook](docs/RUNBOOK.md) and
[engineering handoff](docs/HANDOFF.md#p2-t04-engineering-and-learner-handoff).
