# P2 local runbook

P2-T02 and P2-T03 are owner-accepted with caveats. The tracker is idle and
P2-T04 remains pending. Preflight accepts an idle tracker with a null pointer or one active ticket with the
matching pointer. With the Docker engine available, `npm run preflight`
checks versions, Compose configuration and tracker consistency while
the service containers are stopped.

From the project root on the Docker host, the historical setup sequence was:

```bash
bash scripts/install-node.sh
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
export npm_config_cache="$PWD/.runtime/npm-cache"
npm run preflight
npm ci --strict-peer-deps --ignore-scripts --no-fund --no-audit
npm audit --omit=dev
bash scripts/infra.sh up
```

Preflight checks Node.js, npm, the Docker engine, Compose, and the ticket
tracker. Start requires a broker API response, the configured three-partition
topic, a MongoDB ping, and a writable primary for replica set `rs0`. Repeating
`up` validates the existing topic and replica-set configuration. Host
connections use `127.0.0.1`. MongoDB's direct connection setting is for this
single-endpoint topology.

To start the application, configure two distinct development producer secrets.
Generate the local ignored file once. It is read by the `npm start` command.

```bash
test -f .env || (
  umask 077
  sed '/^P2_ACADEMY_00[12]_TOKEN=/d' .env.example > .env
  printf '\nP2_ACADEMY_001_TOKEN=%s\nP2_ACADEMY_002_TOKEN=%s\n' \
    "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" >> .env
)
npm run build
npm start
```

To enable the report, configure `P2_ACADEMY_001_REPORT_TOKEN` or
`P2_ACADEMY_002_REPORT_TOKEN` in the ignored `.env` and restart the
application. Generate each enabled token with `openssl rand -hex 32`.
Every credential must be distinct. Existing producer-only files remain valid.

### Confirmed purchase revenue

`GET /v1/reports/confirmed-purchase-revenue` accepts an `Authorization: Bearer`
header containing the academy's reporting token. Optional `tenantId` and
`source` query parameters act as assertions and must match the credential.
Missing or invalid read credentials receive 401. Scope mismatches receive 403.

```json
{
  "metric": "confirmed_purchase_revenue",
  "tenantId": "academy_001",
  "source": "payments",
  "currency": "USD",
  "amountMinor": "10000",
  "confirmedPurchaseCount": "1"
}
```

The report totals revenue and counts distinct confirmed purchases from the
same committed snapshot of purchase effects. Both decimal strings preserve
exact values beyond JavaScript's safe integer range. An empty scope returns
`"0"` for both fields. The snapshot covers effects
written by the P2-T02 worker. The approved foundation receipt collection
predates the ledger, and those receipts contribute zero until a historical
migration is reviewed and authorized. If a newly consumed record refers to
a purchase that already has a receipt and lacks an effect, the worker logs
`Existing purchase receipt requires ledger coverage review` and leaves that
offset unfinished for review.

### Refunds and net revenue

`POST /v1/events` uses the same producer credential and admission rules for
`refund.confirmed`. The version 1 refund payload requires
`refundId`, `purchaseId`, a positive safe integer `amountMinor` and `currency`
equal to `USD`. It carries the standard event ID, academy, source and
offset-bearing timestamp in the envelope. HTTP 202 confirms broker admission.

`GET /v1/reports/net-revenue` uses the same reporting credentials and query
assertions as the confirmed purchase report. Gross, applied refunds, net
and unresolved counts come from one scope-specific MongoDB snapshot.
`appliedRefundCount` is the exact decimal-string count of distinct applied
refund effects in that snapshot.

```json
{
  "metric": "net_revenue",
  "tenantId": "academy_001",
  "source": "payments",
  "currency": "USD",
  "grossAmountMinor": "10000",
  "appliedRefundAmountMinor": "3000",
  "appliedRefundCount": "1",
  "netAmountMinor": "7000",
  "ledgerCoverage": "local_ledger",
  "pendingRefundCount": "0",
  "coverageReviewRefundCount": "0"
}
```

`local_ledger` means the snapshot found a purchase effect for every scoped
purchase receipt it observed. `historical_purchase_gap` marks receipts without
effects or an open historical coverage case. Both values describe local data.
The report counts unresolved work separately from applied refunds.

Use `refund_cases` to inspect a scoped refund by tenant, source and refund ID.
The case preserves its first event ID, Kafka position, creation time, decision
and reason. `pending` cases carry `nextAttemptAt`. The worker checks up to 25
due cases per pass in schedule order, beginning the next pass one second after
the prior pass finishes. A missing purchase moves the case back by five
seconds. `coverage_review` holds cases backed only by a historical purchase
receipt. `rejected` records the local cumulative limit decision. External
provider outcomes require separate provider evidence.

### Verification

From another host terminal, confirm `curl --fail http://127.0.0.1:3000/health/ready`.
Readiness records consumer assignment after startup. The two live suites probe
the dependencies and the durable end-to-end outcome independently.

```bash
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:e2e
node --test dist/test/day3/campaign-correction.test.js
```

Live tests create fixtures under uniquely generated P2 database, topic, and
consumer-group names and retain them for local evidence. One test reads the
shared default topic's metadata. On a hosted runner these fixtures belong to
that runner's ephemeral Docker environment. For retained local diagnostics,
compare `integration_record_durable` and `processing_offset_committed` with
the topic, partition and offset printed by the end-to-end test. A publication
failure returns 503 with uncertainty and the diagnostic carries the event ID.
An unfinished record leaves its processing position uncommitted. The
`processing_position_failed` diagnostic includes the reason for an invalid
record, incorrect purchase key, immutable conflict or coverage hold. Inspect the
partition and record before recovering or replaying in a later approved scope.

Inspect infrastructure with `docker compose ps` and
`docker compose logs --tail 100 kafka mongodb`. To shut down, stop the host
application with Control-C and use `bash scripts/infra.sh stop` to retain the
P2 volumes.
