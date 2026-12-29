---
source: scripts/run-script.ts
source_sha256: 7f6402a2a647ed376564aa562d2d37803a92def1535993fb6416057f30c0353a
context_sha256: 8bd2ba52ec29b13b4e09fc32e9a380ff428de70abb0b0150762cd6e243b87464
generated_at: 2026-12-29T05:08:52.534619+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/run-script.ts

## Purpose
Entry-point wrapper for the one-shot scripts in `scripts/db/` and `scripts/ops/`. It gives them a non-zero exit code on failure, cleanup on the failure path, a readable error logged through the shared logger, and a recorded job outcome that health checks and metrics can see. Every crontab line (`docker/crontab`) goes through it.

## Key elements
- `runScript(name, main, cleanup)` is the only export.
  - `name` is the npm script name (for example `reap:orders`). It identifies the job when its outcome is recorded. `undefined` skips recording.
  - `main` is the script's work. Throwing marks the run as failed.
  - `cleanup` is required and runs on both the success and failure paths.
  - The returned promise never rejects. Failure is reported through `process.exitCode`.
- `runChecked` is internal. It runs `main`, then calls `recordJobOutcome(name, { failed: false })` on success. If `main` throws, it logs `Script failed.`, sets `exitCode = 1` and records `{ failed: true, error }`. `cleanup` runs in a `finally` block.
- `refuseToRun` is internal. It handles a failed config validation: it logs the error, sets `exitCode = 1` and runs `cleanup`. It records no job outcome.

## Relationships
- **`src/app/development-doubles.ts`**: `loadDevelopmentDoubles()` runs first. It is a no-op outside `NODE_ENV=development`.
- **`src/app/config.ts`**: lazily imported. `assertProcessConfig()` validates the environment before the script body runs.
- **`src/infrastructure/adapters/logger.ts`**: logs errors and cleanup warnings. The error object is passed whole, not its text.
- **`src/infrastructure/persistence/lease.ts`**: `recordJobOutcome` writes the outcome that `GET /observability/health` and `job_last_success_timestamp_seconds` read.
- **`scripts/db/cache-clear.ts`, `sync-indexes.ts`, `sync-media.ts`** and **`scripts/ops/check-config.ts`, `reencrypt.ts`, `run-job.ts`**: the script entry points that call `runScript`.
- **`tests/unit/scripts/run-script.test.ts`**: unit tests for this wrapper.

## Notes
- Flow: load development doubles, then import config and validate it, then `runChecked`. A validation failure goes to `refuseToRun` instead.
- It sets `process.exitCode` rather than calling `process.exit()`. This lets Node drain stdout and finish pending handles, so in-flight log writes aren't truncated.
- A cleanup failure is logged as a warning only. It never changes the exit code, so a failed `quit()` on a dead socket won't turn a successful run red.
- Pass `name` as `undefined` for one-off setup scripts (`db:*`, `access:*`). They have no schedule to alert on, and `db:cache:clear` never opens Mongo, so writing a lease row would fail. `reap:inactive-accounts` also passes `undefined`, because it records through its own `withLease` document.
- Config validation failure records no job outcome. The job never ran, and recording one needs a database that the bad configuration may describe.
