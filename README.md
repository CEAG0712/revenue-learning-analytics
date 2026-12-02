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
services and verify authenticated purchase admission and reporting. The
application listens on loopback at port 3000. The synthetic purchase fixture carries 10,000 US
dollar minor units. The local worker records the event and its Kafka position
in MongoDB. The owner accepted this foundation with caveats and accepted the
historical compatibility correction. The owner accepted P2-T02 with caveats
for one durable financial effect per confirmed purchase, credential-scoped
USD purchase revenue and the distinct purchase count. The
[runbook](docs/RUNBOOK.md#confirmed-purchase-revenue) describes the response
and historical coverage boundary. Refund-adjusted revenue remains future
scope. Day 3 closed with no active ticket. See the
[Day 4 proposal](docs/HANDOFF.md#proposed-day-4-entry-checkpoint).
