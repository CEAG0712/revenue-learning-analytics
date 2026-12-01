# Architecture

The approved application diagram is displayed in the [README](../../README.md).
Its seven production-target collections are the financial event ledger,
purchases, refunds, campaign metrics, pending events, campaigns and replay
jobs. The local integration stores only `purchase_integration_records`.

## Eight production-target screens

The screen order comes from the supplied AWS Business Native Mentor Journey.
These text entries retain the scope and evidence boundaries. The original
diagram is kept separately, byte for byte.

| Screen and artifact | First-person TryClaim |
| --- | --- |
| 1. Functional · C1–C8 and AC1–AC12 in AGENTS.md | I follow a payment provider's $100 purchase and related $30 refund through authorized admission, processing, recovery and a $70 report. Repeat deliveries and authorized replay must preserve that result. |
| 2. Non-functional · financial and authorization invariants in AGENTS.md | I prioritize tenant isolation and financial correctness under retries. I still need measured lag, freshness, availability, and recovery objectives before promising them. |
| 3. Estimates · capacity-model.md | I size the design around 125.24 modeled peak events per second and examine growth to roughly 1,252. I use measurements to set partitions, capacity and headroom. |
| 4. Application programming interface (API) · POST /v1/events, GET /health/ready | I authenticate the payment producer, confirm its tenant and validate immutable event fields. I return 202 after broker acknowledgment. A reporting interface remains a subsequent design obligation. |
| 5. Database · approved diagram and FinancialPipeline.persistThenCommit | I persist a canonical integration record under a scoped event identity. Later I uphold financial identities and cumulative refunds with transactional state on the ledger boundary. |
| 6. High Level · approved application SVG | I follow the payment producer through the protected production edge, NestJS intake, Kafka and the worker to MongoDB. Reporting reads and replay form distinct future paths. |
| 7. Canvas · exact application SVG and pending source assets | I trace the direction of the purchase, refund, report query and recovery arrows in the approved source and preserve the workspace diagrams when supplied. |
| 8. Scalability · model and Compose scope | I track skew, consumer lag, durable processing rate, recovery and report freshness before sizing production. The local three-partition topology tests wiring within a single failure domain. |

## Amazon Web Services (AWS) architecture views

Both approved AWS views remain required by the source agenda. The source files
for those views were unavailable in the inspected portfolio workspace,
attachments and Downloads. The application SVG is the recovered primary asset.
The original delivery/recovery and financial processing diagrams also require
their approved sources. Keep these as portfolio handoff gaps. The inspected SVG
retains the production edge, Amazon Managed Streaming for Apache Kafka (MSK),
MongoDB, Amazon CloudWatch and Amazon Simple Storage Service (S3) labels.

## Local boundary

Compose binds Kafka and MongoDB host ports to loopback. Network peers on the
dedicated Compose network and processes on the host are trusted in this
synthetic environment. Broker transport is plaintext and MongoDB runs without
database credentials. The application still requires a scoped local producer
credential. A single broker and replica-set member provide integration and
transaction evidence within one failure domain. Production Kubernetes,
Argo CD, cloud services, backups and networking remain designed or deferred.
