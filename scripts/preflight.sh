#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

test "$(node --version)" = v24.23.0
test "$(npm --version)" = 11.21.3
git --version
docker version --format 'Docker Engine {{.Server.Version}} ({{.Server.Arch}})'
docker compose version
docker compose config --quiet
node --input-type=module -e '
  import {readFileSync} from "node:fs";
  import assert from "node:assert/strict";
  const tracker = JSON.parse(readFileSync("feature_list.json", "utf8"));
  assert.equal(tracker.work_in_progress_limit, 1);
  assert.equal(tracker.active_task_id, "P2-T01");
  assert.deepEqual(tracker.tasks.filter((task) => task.status !== "pending").map((task) => task.id), ["P2-T01"]);
'
