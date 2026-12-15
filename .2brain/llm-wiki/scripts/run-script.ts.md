---
source: scripts/run-script.ts
source_sha256: 74e75d37fb8d497f831e9fe23fc92b334aaea1f23b64466d88383a93b6e75d7a
context_sha256: 4921583c93479cdc7d5d7d698fb907db3176bdcd18c496ad92085e036023e831
generated_at: 2026-12-14T10:12:52.398139+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/run-script.ts

## Purpose
Entry-point wrapper for the one-shot scripts under `db/` and `ops/` (including the cron jobs listed in `docker/crontab`). It gives each script a non-zero exit code on failure, guaranteed cleanup on both success and failure paths, a readable logged error, and a recorded job outcome that the health endpoint and the `job_last_success_timestamp_seconds` metric can see.

## Key elements
- `runScript(name, main, cleanup)` — the only export. Returns a promise that never rejects; failure is reported through `process.exitCode`, so callers need no `.catch`.
  - `name`: the npm script name (e.g. `reap:orders`), used as the job identity. Pass `undefined` for one-off setup scripts (`db:*`, `access:*`) that have no schedule to alert on. `db:cache:clear` never opens Mongo, so a lease row would fail.
  - `main`: the script's work. Throwing marks the run as failed.
  - `cleanup`: required, with no default. It runs on both paths.
- `runChecked` (internal) — runs `main`, then calls `recordJobOutcome(name, { failed: false })` on success. On a throw it logs the error and stack, sets `exitCode = 1`, and records `{ failed: true, error }`. `cleanup` runs in `finally`.
- `refuseToRun` (internal) — used when config validation fails. It logs "Script refused to run: invalid configuration.", sets `exitCode = 1`, and still runs `cleanup`. It records no job outcome.

## Relationships
- `src/app/development-doubles.ts`: `loadDevelopmentDoubles()` runs first. It is a no-op outside `NODE_ENV=development`.
- `src/app/config.ts`: imported lazily, then `assertProcessConfig()` validates the environment before `main` runs.
- `src/infrastructure/adapters/logger.ts`: all error and warning output goes through `logger`.
- `src/infrastructure/persistence/lease.ts`: `recordJobOutcome` stores the job outcome.
- Callers (the neighbor scripts in `scripts/db/`, `scripts/ops/`, `scenarios/apply.ts`, `src/modules/*/scripts/*`, and `tests/replicas/support/grant-role.ts`) wrap their work in `runScript`.

## Notes
- It sets `process.exitCode` rather than calling `process.exit()`, so Node can drain stdout and pending handles and in-flight log writes are not truncated.
- Config validation runs before `main`. A script that fails validation never loads the config module's later work, and no outcome is recorded, because recording needs the database the bad configuration may describe.
- A cleanup failure is logged as a warning and does not change `exitCode`. A failed `quit()` on a dead socket cannot turn a successful run into a failure.
- `reap:inactive-accounts` passes `undefined` as `name` and records its outcome through its own `withLease` document, which already enforces "exactly one runner".
