---
source: scripts/ops/run-job.ts
source_sha256: 05c98b922c97ad425cd2817af98194a109ec0df7c953613440139841edff0c23
context_sha256: 9e970688743a63c31026d08d618a91ba7d6518e82d0852fa1ecd1500c2d4c4e7
generated_at: 2026-12-14T10:11:47.645956+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ops/run-job.ts

## Purpose
The single runner for every scheduled job, invoked as `npm run job <name>` (e.g. `npm run job reap:orders`). It looks up the named job declaration, connects, boots like the app, runs the job (under its lease, if it has one), and records the outcome for `/observability/health`. It is meant to be run from cron (`docker/crontab`, generated from the same declarations), never on boot. With no name or an unknown name it exits non-zero and lists the known jobs.

## Key elements
- `allJobs()`: the full job list: `appJobs` (jobs owned by no module) followed by `resolveJobs(enabledModules)`.
- `execute(job)`: connects and runs the work. By default it runs `startJob()`, then `prepareJob()`, then `runJobWork(job)`. If `job.connectFirst === false`, it runs `runJobWork(job)` first and calls `startJob()` afterwards, and it skips `prepareJob()`.
- `requestedJob()`: parses one positional job name with `node:util` `parseArgs`. If the name matches no job, it prints `Unknown job ...` with the known names and calls `process.exit(1)`.
- Top-level `job`: the resolved job, evaluated at module load.
- Entry point: `void runScript(...)`. It passes `job.name` as the record name only when the job has no `lease`. A leased job records its outcome through its own lease document, so a skipped run doesn't read as a success. The cleanup callback runs `stopDatabase()` and `stopQueue()` together.

## Relationships
- `src/app/jobs.ts`: supplies `appJobs`, the declarations that belong to no module.
- `src/modules.ts` and `src/kernel/registry.ts`: `enabledModules` is passed to `resolveJobs`, which collects module-declared jobs. The `JobDeclaration` type also comes from the registry.
- `scripts/ops/prepare-job.ts`: provides `prepareJob` (boot like the app) and `runJobWork` (run the job, under its lease if present).
- `scripts/run-script.ts`: `runScript` wraps execution and records the outcome, closing the connections on both paths.
- `src/infrastructure/runtime/database.ts`: `startJob` connects and `stopDatabase` closes the connection.
- `src/infrastructure/adapters/queue.ts`: `boundQueueRetries` and `stopQueue`.
- `src/infrastructure/config/dotenv.ts` and `src/infrastructure/runtime/mongoose-boot.ts`: imported for side effects, before anything else loads.
- `tests/unit/scripts/ops/reencrypt.test.ts`: listed as a graph neighbor. No interaction is visible in this file.

## Notes
- Import order matters. `mongoose-boot` must load before any model, because Mongoose defaults are read when schemas are built.
- `boundQueueRetries()` is called because a job process has no forced-exit deadline. It must give up on a dead broker rather than retry forever.
- Jobs are idempotent, so a missed or overlapping cron run costs nothing.
- The job lookup and `process.exit(1)` happen at import time, not inside the entry function.
- The floating-promise lint rule is disabled on the `runScript` call because `runScript` never rejects (failure is reported via `process.exitCode`).
