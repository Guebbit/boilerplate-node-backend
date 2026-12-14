---
source: scripts/run-script.ts
source_sha256: 74e75d37fb8d497f831e9fe23fc92b334aaea1f23b64466d88383a93b6e75d7a
context_sha256: c7309648695f40c6e0b73e647f21b446518ff82cf4a0498c83ad8641a5b4a204
generated_at: 2026-12-14T07:23:25.994117+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/run-script.ts

## Purpose
Entry-point wrapper for the one-shot scripts in `scripts/db/` and `scripts/ops/`, including every crontab line in `docker/crontab`. It gives scripts a non-zero exit code on failure, cleanup on both success and failure paths, a readable error logged through the shared logger, and a recorded job outcome that `GET /observability/health` and `job_last_success_timestamp_seconds` can see.

## Key elements
- `runScript(name, main, cleanup)` (exported): the only public entry point. It returns a promise that never rejects, because failure is reported through `process.exitCode`.
  - `name`: the job identity, i.e. the npm script name (e.g. `reap:orders`). `undefined` skips outcome recording.
  - `main`: the script's work. Throwing marks the run as failed.
  - `cleanup`: required (no default). It runs on both the success and failure paths.
- `runChecked(name, main, cleanup)` (internal): runs `main` once the config is validated.
  - On success it calls `recordJobOutcome(name, { failed: false })`.
  - On failure it logs "Script failed." with the message and stack, sets `exitCode = 1`, and records `{ failed: true, error }`.
  - In `finally` it runs `cleanup`. A cleanup failure is logged as a warning and does not change the exit code.
- `refuseToRun(error, cleanup)` (internal): used when config validation fails. It logs "Script refused to run: invalid configuration.", sets `exitCode = 1`, and still runs `cleanup`. It records no job outcome.

## Relationships
- `src/app/development-doubles.ts`: `loadDevelopmentDoubles()` is awaited first. It is a no-op outside `NODE_ENV=development`, and it makes `log` a valid mail transport in development.
- `src/app/config.ts`: lazily imported with `import('../src/app/config')`. `assertProcessConfig()` validates the environment before the script body runs.
- `src/infrastructure/adapters/logger.ts`: provides the `logger` used for error and warning output.
- `src/infrastructure/persistence/lease.ts`: `recordJobOutcome` writes the success or failure record for a named job. `reap:inactive-accounts` passes `undefined` and records through its own `withLease` document instead.
- `scripts/db/cache-clear.ts`, `scripts/db/sync-indexes.ts`, `scripts/db/sync-media.ts`, `scripts/ops/check-config.ts`, `scripts/ops/reencrypt.ts`, `scripts/ops/run-job.ts`, `scenarios/apply.ts`: graph neighbors that depend on this wrapper. The file's doc comment names the `db/` and `ops/` scripts as its callers.
- `tests/unit/scripts/run-script.test.ts`: unit tests for this module.

## Notes
- Exit is via `process.exitCode`, not `process.exit()`, so Node can drain stdout and finish pending handles instead of truncating in-flight log writes.
- A one-off `db:*`/`access:*` setup script passes `undefined` as `name`. It has no scheduled interval to alert on. `db:cache:clear` never opens Mongo, so writing a lease row for it would fail.
- Config validation runs before `main`, and `config` is imported lazily. A script that fails validation never loads what it would have run.
- If `recordJobOutcome` throws inside the `catch` block, the `finally` cleanup still runs. Only the cleanup call itself is wrapped in its own try/catch.
