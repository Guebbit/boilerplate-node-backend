---
source: scripts/run-script.ts
source_sha256: 7f6402a2a647ed376564aa562d2d37803a92def1535993fb6416057f30c0353a
context_sha256: ef93417681d3bffd2e84e3fea130a09773e55749cf0095558c345596a30f785d
generated_at: 2026-12-29T05:55:28.163917+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/run-script.ts

## Purpose
Entry-point wrapper for the one-shot scripts in `db/` and `ops/`. `runScript` validates the process configuration, runs the script body, sets a non-zero exit code on failure, always runs the caller's cleanup, logs errors through the shared logger, and (for named jobs) records a success or failure outcome that the health endpoint and `job_last_success_timestamp_seconds` can read.

## Key elements
- **`runScript(name, main, cleanup)`** is the only export. It returns a promise that never rejects, because failure is reported through `process.exitCode`.
  - `name` is the job identity, which is the npm script name (e.g. `reap:orders`). It is `undefined` for one-off `db:*`/`access:*` setup scripts, which then skip outcome recording.
  - `main` is the script's work. If it throws, the run counts as failed.
  - `cleanup` is required and has no default. It closes whatever `main` opened.
- **`runChecked`** (internal) runs `main`, then calls `recordJobOutcome(name, { failed: false })` on success. On a throw, it logs `Script failed.`, sets `exitCode = 1` and records `{ failed: true, error }`. In `finally` it runs `cleanup`. A cleanup failure is logged as a warning and does not change the exit code.
- **`refuseToRun`** (internal) handles a configuration that fails validation. It logs `Script refused to run: invalid configuration.`, sets `exitCode = 1` and still runs `cleanup`. It records no job outcome.

## Relationships
- `src/app/development-doubles` — `loadDevelopmentDoubles()` is called first. It does nothing outside `NODE_ENV=development`.
- `src/app/config` — loaded lazily with a dynamic `import`. `assertProcessConfig()` validates the environment before the script runs, so a script that fails validation never loads what it would have run.
- `src/infrastructure/adapters/logger` — all error and warning logging.
- `src/infrastructure/persistence/lease` — `recordJobOutcome` writes the job outcome. `reap:inactive-accounts` passes `undefined` and records through its own `withLease` document.
- The `scripts/db/*`, `scripts/ops/*`, `src/modules/access/scripts/bootstrap-access.ts` and `src/modules/account/scripts/refresh-breached-passwords.ts` entry points are the callers that wrap their work in `runScript`. The `docker/crontab` lines also go through it.
- `tests/unit/scripts/run-script.test.ts` covers it, and `tests/replicas/support/grant-role.ts` is related through the dependency graph.

## Notes
- The code sets `process.exitCode` instead of calling `process.exit()`, so Node can drain stdout and pending handles without truncating log writes.
- The code passes the error object itself to the logger, never its text, because the logger can only clean what it receives whole.
- A job that fails configuration validation records no outcome. It never ran, and recording one needs the database that the bad configuration may describe.
- `db:cache:clear` never opens Mongo, so it passes `undefined` as `name`. A lease row would fail outright for it.
