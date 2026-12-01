# P2-T01 local runbook

From the project root on the Docker host:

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

From another host terminal, confirm `curl --fail http://127.0.0.1:3000/health/ready`.
Readiness records consumer assignment after startup. The two live suites probe
the dependencies and the durable end-to-end outcome independently.

```bash
export PATH="$PWD/.runtime/node-v24.23.0/bin:$PATH"
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:e2e
```

Live tests create fixtures under uniquely generated P2 database, topic, and
consumer-group names and retain them for local evidence. One test reads the
shared default topic's metadata. On a hosted runner these fixtures belong to
that runner's ephemeral Docker environment. For retained local diagnostics,
compare `integration_record_durable` and `processing_offset_committed` with
the topic, partition and offset printed by the end-to-end test. A publication
failure returns 503 with uncertainty and the diagnostic carries the event ID.
An unfinished record leaves its processing position uncommitted. Inspect the
partition and record before recovering or replaying in a later approved scope.

Inspect infrastructure with `docker compose ps` and
`docker compose logs --tail 100 kafka mongodb`. To shut down, stop the host
application with Control-C and use `bash scripts/infra.sh stop` to retain the
P2 volumes.
