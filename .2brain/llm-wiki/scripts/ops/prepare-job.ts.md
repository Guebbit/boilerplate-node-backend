---
source: scripts/ops/prepare-job.ts
source_sha256: afc7fb05b039b72f7e0c783d5e1d67b145d3f6958f4ad583f4ab92beb0cdb156
context_sha256: be38efa618c39e8ff9f78f821d0a4bf6018bd41bef6fcab7e8c74cb60e936968
generated_at: 2026-12-14T07:21:59.838782+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ops/prepare-job.ts

## Purpose
Holds the two shared pieces of a scheduled job's lifecycle: what gets installed before the job runs (`prepareJob`) and how the work itself executes afterward (`runJobWork`). `run-job.ts` and the tests that drive a job through the runner's own path both use it. Every job boots the way the app does, with no per-job opt-in, so a mail built in cron reads like one built in the web process.

## Key elements
- **`prepareJob()`**: Calls `registerModules(enabledModules)` to install every module's event subscriptions, then returns `bootRendering()`, which loads translations, mail templates and the admin copy overlay. It needs the database because the overlay is read from it.
- **`runJobWork(job)`**: Runs `job.run()` and then `settleOutboxNudges()`, so listeners and the mail they build finish before connections close.
  - With no `job.lease`, it runs the work plainly.
  - With a lease, it runs inside `withLease(job.name, job.lease.ttlMs, ...)`. The settle step happens inside the lease.
  - If the lease is already held, it logs `"<name> skipped: another holder already has the lease."` at info level.

## Relationships
- `scripts/ops/run-job.ts`: the runner that consumes both exports. The tests that drive a job through the runner's path share them as well.
- `src/kernel/registry.ts`: provides `registerModules` and the `JobDeclaration` type (`name`, `run`, optional `lease` with `ttlMs`).
- `src/modules.ts`: supplies `enabledModules`, which is passed to `registerModules`.
- `src/app/boot-rendering.ts`: supplies `bootRendering`, which `prepareJob` returns.
- `src/kernel/outbox.ts`: supplies `settleOutboxNudges`, called after each job's run.
- `src/infrastructure/persistence/lease.ts`: supplies `withLease`, used for jobs that declare a lease.
- `src/infrastructure/adapters/logger.ts`: supplies `logger`, used for the skipped-run message.
- `tests/unit/scripts/ops/reencrypt.test.ts`: a neighbor in the dependency graph. This file's content shows no direct interaction with it.

## Notes
- Event subscriptions must be registered because an event is unheard without them, and the outbox relay refuses to run with none.
- A job declared with `connectFirst: false` skips `prepareJob`, since the overlay needs the database.
- `withLease` returns `undefined` for a skipped run, and a job's own result is often `undefined` too. So the work callback returns `true` to mark that it ran.
- The settle step runs inside the lease, so the lease is held until the job's announced events have been handled.
