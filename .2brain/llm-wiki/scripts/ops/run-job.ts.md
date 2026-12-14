---
source: scripts/ops/run-job.ts
source_sha256: 05c98b922c97ad425cd2817af98194a109ec0df7c953613440139841edff0c23
context_sha256: 9e970688743a63c31026d08d618a91ba7d6518e82d0852fa1ecd1500c2d4c4e7
generated_at: 2026-12-14T07:22:20.971098+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ops/run-job.ts

## Purpose
The single runner for every scheduled job, invoked as `npm run job <name>` (e.g. `npm run job reap:orders`). It looks up the named job declaration, connects, boots like the app, runs the job (under its lease, if it has one), and records the outcome for `/observability/health`. It is meant to be run from cron (`docker/crontab`, generated from the same declarations), never on boot. With no name or an unknown name, it exits non-zero and lists the known jobs.

## Key elements
- `allJobs()`: returns every job this build runs: `appJobs` first, then `resolveJobs(enabledModules)`.
- `execute(job)`: sequences connection, boot and work. By default it runs `startJob()`, then `prepareJob()`, then `runJobWork(job)`. If `job.connectFirst === false`, it runs the work first and calls `startJob()` after it, with no `prepareJob()` step.
- `requestedJob()`: parses positional args with `node:util` `parseArgs`, takes the first as the job name, and finds the matching declaration. If none matches, it prints `Unknown job ...` with the known names and calls `process.exit(1)`.
- Module-level `job`: the resolved job. It is evaluated at import time.
- Entry point: `boundQueueRetries()`, then `void runScript(...)`.

## Relationships
- `scripts/ops/prepare-job.ts`: supplies `prepareJob` (boot step) and `runJobWork` (the work itself).
- `scripts/run-script.ts`: `runScript(name, fn, cleanup)` wraps the run. It records the outcome and closes connections on both success and failure.
- `src/app/jobs.ts`: provides `appJobs`, the declarations that belong to no module.
- `src/modules.ts`: provides `enabledModules`, which `resolveJobs` (from `src/kernel/registry.ts`) turns into module-owned job declarations. The `JobDeclaration` type also comes from the registry.
- `src/infrastructure/adapters/queue.ts`: `boundQueueRetries` is called at startup, and `stopQueue` is part of cleanup.
- `src/infrastructure/runtime/database.ts`: `startJob` connects, and `stopDatabase` is part of cleanup.
- `src/infrastructure/config/dotenv.ts` and `src/infrastructure/runtime/mongoose-boot.ts`: imported for side effects. Both must load before anything else.
- `tests/unit/scripts/ops/reencrypt.test.ts`: the file does not show how it relates to this one.

## Notes
- Import order matters. `mongoose-boot` must load before any model, because Mongoose defaults are read at schema build.
- A leased job passes `undefined` as the name to `runScript`. It records its outcome through its own lease document, so a skipped run does not read as a success.
- `boundQueueRetries()` is called because a job process has no forced-exit deadline. It must give up on a dead broker rather than retry forever.
- `runScript` never rejects; failure is reported via `process.exitCode`, which is why the floating promise is deliberate.
- Jobs are idempotent, so a missed or overlapping run costs nothing.
- Jobs are declared on the owning module's manifest (`AppModule.jobs`) or in `src/app/jobs.ts`, not in this file.
