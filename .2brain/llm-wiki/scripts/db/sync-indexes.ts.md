---
source: scripts/db/sync-indexes.ts
source_sha256: 5693eefbf44505b733549ecb3ab425d742a73b85ef56ba4bfb198218773953ba
context_sha256: 3ce5f02c26e000e935072f4c2c1d51a19ccccea772dcf6cd2c2dedf34bc1b66b
generated_at: 2026-12-24T23:21:04.431683+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/db/sync-indexes.ts

## Purpose
CLI script behind `npm run db:sync` that makes the database's indexes match the schemas declared on each module's `model.ts`. It replaces the schema half of a migration tool. It is idempotent, so it can run on every boot and deploy. By default it only adds indexes and never drops undeclared ones, so a rolled-back older release can't delete a newer release's indexes.

## Key elements
- `checkOnly` — set by the `--check` flag. Prints the plan, changes nothing, and sets exit code 1 if applying would change something.
- `prune` — set by the `--prune` flag. Also drops every undeclared index. This is meant for dev, and a deploy never passes it.
- `describe(diff)` — formats one collection's `IndexDiff` as one line per index:
  - `+ create`
  - `~ replace`
  - `- drop retired`
  - `- drop undeclared`
  - `= undeclared, kept`
- `report(plan, heading)` — logs the formatted plan, or "nothing to do" when the plan is empty.
- `sync()` — the main routine:
  - Sets `mongoose.set('autoIndex', false)`.
  - Calls `startJob()`.
  - With `--check`, calls `planIndexSync({ prune })` and sets `process.exitCode = 1` if any diff `hasChanges`.
  - Otherwise calls `applyIndexSync({ prune })` and reports the result.
- The final `void runScript(undefined, sync, () => connection.close())` call runs `sync` and closes the connection afterwards.

## Relationships
- `./index-sync` supplies the logic: `planIndexSync`, `applyIndexSync`, `hasChanges` and the `IndexDiff` type. This file handles flags, output and lifecycle.
- `../cli` supplies `hasFlag` for parsing `--check` and `--prune`.
- `../run-script` supplies `runScript`, which wraps execution, owns the failure-path exit code, and runs the cleanup callback.
- `@infrastructure/runtime/database` supplies `startJob` (connects) and `connection` (closed on cleanup).
- `@infrastructure/runtime/mongoose-boot` is imported first, before any model loads, because Mongoose defaults are read at schema build.
- `@infrastructure/config/dotenv` loads the environment.
- `@infrastructure/adapters/logger` is used for all output.
- `k8s/base/setup.yaml` is a graph neighbor and is not referenced in this file. The header describes the script as running on every boot and deploy.

## Notes
- `autoIndex` is disabled on purpose. Otherwise Mongoose would build indexes on connect. That would make `--check` write to the database, and on the apply path it would race the reconciliation.
- Two kinds of index are dropped without `--prune`: an index whose options changed (replaced) and a name a model listed as retired.
- `--check` sets `process.exitCode` directly instead of throwing. A plan is not a failure, and throwing would print a stack trace.
- `runScript` is passed `undefined` for its first argument. This is a deploy-time setup script, not a `docker/crontab` job, so it takes no part in job-health or metric tracking.
- `npm run host -- db:sync` runs it from the host against a containerised database.
