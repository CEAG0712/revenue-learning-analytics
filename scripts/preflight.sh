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
  const active = tracker.tasks.filter((task) => task.status === "in_progress");
  assert.ok(active.length <= tracker.work_in_progress_limit, "Too many active tickets");
  const expectedPointer = active.length === 0 ? null : active[0].id;
  assert.ok(active.length === 0 || typeof expectedPointer === "string" && expectedPointer.length > 0,
    "Active ticket must have an ID");
  assert.equal(tracker.active_task_id, expectedPointer, "Active ticket pointer does not match active tickets");
'
