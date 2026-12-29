---
source: scripts/ops/run-job.ts
source_sha256: 520d126288a32dcf52b8a24228b9165490e22d798f97e0df786ade3bb5ff6099
context_sha256: 3146f3ec2be75db0469674c2bf6a91d6725b5370401b20bb4da4639263028b92
generated_at: 2026-12-29T05:55:20.034160+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ops/run-job.ts

## Purpose
The single runner for every scheduled job, invoked as `npm run job <name>` (for example `npm run job reap:orders`). It looks up the named job declaration, connects, boots like the app, runs the job (under its lease if it has one), and records the outcome for `/observability/health`. It is meant to run from cron (`docker/crontab`, generated from the same declarations) and never on boot. With no name, or an unknown one, it prints the known jobs and exits with code 1.

## Key elements
- `allJobs()`: returns `appJobs` (jobs no module owns) followed by `resolveJobs(enabledModules)` (each enabled module's jobs).
- `execute(job)`: sequences connection and work.
  - Default order: `startJob()`, then `prepareJob()`, then `runJobWork(job)`.
  - If `job.connectFirst === false`, it runs `runJobWork(job)` first and calls `startJob()` afterwards. That job skips `prepareJob()`, so nothing is booted for it.
- `requestedJob()`: reads one positional argument with `node:util` `parseArgs`. It finds the matching job, or logs the known names and calls `process.exit(1)`.
- Module-level `job`: the resolved job. It is computed at import time.
- Entry point: `runScript(job.lease ? undefined : job.name, () => execute(job), cleanup)`. The cleanup callback runs `stopDatabase()`, `stopQueue()`, `stopCache()` and `stopLimitsRedis()` in parallel.

## Relationships
- `scripts/run-script.ts`: `runScript` wraps the run. It records the outcome and sets `process.exitCode` on failure instead of rejecting.
- `scripts/ops/prepare-job.ts`: provides `prepareJob` (app-style boot) and `runJobWork` (executes the job).
- `src/app/jobs.ts`: provides `appJobs`.
- `src/modules.ts` and `src/kernel/registry.ts`: `enabledModules` is passed to `resolveJobs`, and `JobDeclaration` is the declaration type.
- `src/infrastructure/runtime/database.ts`: provides `startJob` and `stopDatabase`.
- `src/infrastructure/adapters/queue.ts`: provides `boundQueueRetries` and `stopQueue`.
- `src/infrastructure/adapters/cache.ts` and `limits-redis.ts`: provide `stopCache` and `stopLimitsRedis`, used at shutdown.
- `src/infrastructure/config/dotenv.ts` and `src/infrastructure/runtime/mongoose-boot.ts`: side-effect imports that load env and Mongoose defaults.
- `tests/unit/scripts/ops/run-job.test.ts` and `reencrypt.test.ts`: unit tests in the neighbor graph. Only `run-job.test.ts` is named for this script.

## Notes
- Import order matters. `dotenv` and `mongoose-boot` must load before any model, because Mongoose defaults are read when schemas are built.
- A leased job passes `undefined` as the record name to `runScript`. It records through its own lease document, so a skipped run does not read as a success.
- `boundQueueRetries()` runs at module load. A job process has no forced-exit deadline, so it must give up on a dead broker instead of retrying forever.
- Jobs are expected to be idempotent, so a missed or overlapping cron run costs nothing.
- Job declarations live on a module's `AppModule.jobs`, or in `src/app/jobs.ts` if no module owns the job. Reference docs: `docs/reference/ops.md#scheduled-jobs`.
