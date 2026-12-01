#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

wait_for() {
  local description=$1
  shift
  local deadline=$((SECONDS + 90))
  until "$@" >/dev/null 2>&1; do
    if (( SECONDS >= deadline )); then
      printf 'Timed out waiting for %s\n' "$description" >&2
      docker compose ps >&2
      docker compose logs --tail 40 >&2
      return 1
    fi
    sleep 2
  done
  printf 'Ready: %s\n' "$description"
}

kafka_ready() {
  docker compose exec -T kafka /opt/kafka/bin/kafka-broker-api-versions.sh \
    --bootstrap-server kafka:9092 --command-config /dev/stdin <<<'request.timeout.ms=3000
default.api.timeout.ms=5000'
}

mongo_eval() {
  docker compose exec -T mongodb mongosh --quiet \
    'mongodb://127.0.0.1:27017/?directConnection=true&serverSelectionTimeoutMS=3000&socketTimeoutMS=5000' \
    --eval "$1"
}

case "${1:-}" in
  up)
    docker compose config --quiet
    docker compose up -d kafka mongodb
    wait_for 'Kafka broker API' kafka_ready
    docker compose exec -T kafka /opt/kafka/bin/kafka-topics.sh \
      --bootstrap-server kafka:9092 --command-config /dev/stdin \
      --create --if-not-exists --topic financial.events.v1 --partitions 3 --replication-factor 1 \
      <<<'request.timeout.ms=5000
default.api.timeout.ms=10000'
    topic=$(docker compose exec -T kafka /opt/kafka/bin/kafka-topics.sh \
      --bootstrap-server kafka:9092 --command-config /dev/stdin \
      --describe --topic financial.events.v1 <<<'request.timeout.ms=5000
default.api.timeout.ms=10000')
    printf '%s\n' "$topic"
    if ! grep -Eq 'PartitionCount: *3[[:space:]]+ReplicationFactor: *1([[:space:]]|$)' <<<"$topic"; then
      printf 'The financial topic must have three partitions and replication factor one.\n' >&2
      exit 1
    fi

    wait_for 'MongoDB ping' mongo_eval 'quit(db.adminCommand({ping: 1}).ok === 1 ? 0 : 1)'
    mongo_eval '
      try {
        const config = rs.conf();
        if (config._id !== "rs0" || config.members.length !== 1 ||
            config.members[0].host !== "mongodb:27017") {
          throw Error("Unexpected existing replica-set configuration");
        }
      } catch (error) {
        if (error.codeName !== "NotYetInitialized") throw error;
        const result = rs.initiate({_id: "rs0", members: [{_id: 0, host: "mongodb:27017"}]});
        if (result.ok !== 1) throw Error("Replica-set initialization failed");
      }
    '
    wait_for 'MongoDB rs0 writable primary' mongo_eval '
      const result = db.adminCommand({hello: 1});
      quit(result.setName === "rs0" && result.isWritablePrimary ? 0 : 1)
    '
    mongo_eval 'print("MongoDB server " + db.version()); quit(db.version() === "7.0.48" ? 0 : 1)'
    docker compose exec -T kafka /opt/kafka/bin/kafka-topics.sh --version
    ;;
  stop)
    docker compose stop kafka mongodb
    ;;
  *)
    printf 'Usage: bash scripts/infra.sh up|stop\n' >&2
    exit 2
    ;;
esac
