# Capacity model

| Input | Approved modeled value |
| --- | --- |
| Campaigns | 20 academies × 10 active campaigns = 200 |
| Annual ad spend and improvement scenario | $3,000,000 × 10% = $300,000 potential annual allocation improvement |
| Daily deliveries | 1,082,046, including 5% additional duplicate deliveries |
| Average rate | 1,082,046 ÷ 86,400 ≈ 12.52 events per second |
| Peak scenario | Approximately 125.24 events per second |
| Growth scenario | 2,000 campaigns and approximately 1,252 peak events per second |
| Report requests | 6,000 per day |
| Production Kafka | Seven-day retention, replication factor three |
| Application | Proposed spare capacity of 30% of sustainable processing capacity |

The inputs are modeled. The project targets are 200 daily campaigns and
$300,000 potential annual allocation improvement. Payload sizes, compression,
failure-domain overhead, report freshness and read burst distribution require
measurement or further design inputs. A local single-broker test verifies
the integration. Throughput, production recovery and financial savings are unmeasured.

Local envelope is two virtual CPUs and 2 GiB per dependency and a 512 MiB Kafka
heap. The NestJS process runs on the host.
