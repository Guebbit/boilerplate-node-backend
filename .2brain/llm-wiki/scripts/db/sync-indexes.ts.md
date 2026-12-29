---
source: scripts/db/sync-indexes.ts
source_sha256: 5693eefbf44505b733549ecb3ab425d742a73b85ef56ba4bfb198218773953ba
context_sha256: 3b981801bb939e19070240b21c843e87cabac185c3333dcf1cfa59d8d6d0e210
generated_at: 2026-12-29T05:05:51.177656+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/db/sync-indexes.ts

## Purpose
CLI entry point for `npm run db:sync`. It reconciles the database's indexes with the ones declared on each module's `model.ts`. It is idempotent, so it can run on every boot or deploy. By default it only adds indexes and never drops them unexpectedly. This means an older release run after a rollback can't delete a newer release's indexes.

## Key elements
- `checkOnly` is set by `--check`. The script prints the plan, changes nothing, and sets `process.exitCode = 1` if applying would change anything.
- `prune` is set by `--prune`. It also drops every index that no schema declares. This is meant for dev, and a deploy never passes it.
- `describe(diff)` formats one collection's `IndexDiff` as one line per index:
  - `+` create
  - `~` replace
  - `-` drop retired
  - `-` drop undeclared
  - `=` undeclared and kept
- `report(plan, heading)` logs the formatted plan. If the plan is empty, it logs "nothing to do" instead.
- `sync()` is the main routine:
  1. It sets `mongoose.set('autoIndex', false)`.
  2. It calls `startJob()`.
  3. In check mode, it calls `planIndexSync({ prune })`, reports the plan, and sets the exit code if `hasChanges` is true for any diff.
  4. Otherwise, it reports the result of `applyIndexSync({ prune })`.
- The last line runs `void runScript(undefined, sync, () => connection.close())`.

## Relationships
- `./index-sync` holds the planning and applying logic (`planIndexSync`, `applyIndexSync`, `hasChanges`, `IndexDiff`). This file handles flags, output, and exit code.
- `../cli` provides `hasFlag`, used to read `--check` and `--prune`.
- `../run-script` provides `runScript`, which wraps `sync` and owns the failure exit code. A cleanup callback closes the connection.
- `@infrastructure/runtime/database` provides `startJob` (connect) and `connection` (closed on cleanup).
- `@infrastructure/runtime/mongoose-boot` is imported for its side effects, before any model loads, because Mongoose defaults are read when schemas are built.
- `@infrastructure/config/dotenv` is imported for its side effects and loads environment configuration.
- `@infrastructure/adapters/logger` provides `logger`, used for all output.

## Notes
- `autoIndex` is disabled on purpose. Left on, Mongoose would build indexes on connect, so `--check` would write to the database and the apply path would race the reconciliation.
- Always dropped, with no flag: an index whose options changed (replaced), and a name a model listed as retired. Only `--prune` drops the other undeclared indexes. Run `--check` first.
- In check mode, an undeclared index that would only be kept is reported but doesn't count as a change. The exit code is set directly instead of throwing, so no stack trace is printed.
- `runScript` is passed `undefined` as its first argument. This is a deploy-time setup script, not a `docker/crontab` job, so it takes no part in job-health or metric tracking.
- To run against a containerised database from the host, use `npm run host -- db:sync`.
