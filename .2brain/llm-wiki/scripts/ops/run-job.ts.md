---
source: scripts/ops/run-job.ts
source_sha256: 520d126288a32dcf52b8a24228b9165490e22d798f97e0df786ade3bb5ff6099
context_sha256: 3146f3ec2be75db0469674c2bf6a91d6725b5370401b20bb4da4639263028b92
generated_at: 2026-12-29T05:08:44.530062+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ops/run-job.ts

## Purpose
The single runner for every scheduled job, invoked as `npm run job <name>` (for example `npm run job reap:orders`). It looks up the named job declaration, connects, boots like the app, runs the job (under its lease, if it has one) and records the outcome for `/observability/health`. It is meant to be run from cron (`docker/crontab`, generated from the same declarations), never on boot. With no name or an unknown name, it prints the known jobs and exits non-zero.

## Key elements
- `allJobs()` returns the jobs this build runs. These are `appJobs` (jobs no module owns), followed by `resolveJobs(enabledModules)`.
- `execute(job)` sequences connection and work:
  - By default it runs `startJob()`, then `prepareJob()`, then `runJobWork(job)`.
  - If `job.connectFirst === false`, it runs `runJobWork(job)` first and calls `startJob()` after. Such a job skips `prepareJob()`.
- `requestedJob()` parses the positional argument with `node:util` `parseArgs`. It finds the matching job by name, or prints an error listing the known jobs and calls `process.exit(1)`.
- `job` is resolved at module load. It is the job named on the command line.
- Entry point: `runScript(job.lease ? undefined : job.name, () => execute(job), cleanup)`. The cleanup callback calls `stopDatabase()`, `stopQueue()`, `stopCache()` and `stopLimitsRedis()` together via `Promise.all`.

## Relationships
- `@infrastructure/config/dotenv` and `@infrastructure/runtime/mongoose-boot` are imported for side effects at the top. The Mongoose defaults are read when schemas are built, so this import must come before any model loads.
- `scripts/ops/prepare-job.ts` supplies `prepareJob` (the app-style boot) and `runJobWork` (the job's actual work).
- `scripts/run-script.ts` supplies `runScript`. It records the outcome and reports failure through `process.exitCode`.
- `src/app/jobs.ts` supplies `appJobs`. `src/modules.ts` supplies `enabledModules`, and `@kernel/registry` supplies `resolveJobs` and the `JobDeclaration` type.
- `@infrastructure/runtime/database` supplies `startJob` and `stopDatabase`.
- `@infrastructure/adapters/queue` supplies `boundQueueRetries` and `stopQueue`. `cache` supplies `stopCache`, and `limits-redis` supplies `stopLimitsRedis`.
- Tests are in `tests/unit/scripts/ops/run-job.test.ts`. `reencrypt.test.ts` is also a graph neighbor.

## Notes
- A leased job passes `undefined` as the name to `runScript`. It records its outcome through its own lease document, so a skipped run does not read as a success.
- `boundQueueRetries()` is called before the job starts. A job process has no forced-exit deadline, so it must give up on a dead broker instead of retrying forever.
- Every job is idempotent, so a missed or overlapping run costs nothing.
- The top-level `void runScript(...)` carries an eslint-disable for no-floating-promises, because `runScript` never rejects.
- See `docs/reference/ops.md#scheduled-jobs` for more.
