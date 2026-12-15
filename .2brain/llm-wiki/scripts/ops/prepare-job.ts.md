---
source: scripts/ops/prepare-job.ts
source_sha256: afc7fb05b039b72f7e0c783d5e1d67b145d3f6958f4ad583f4ab92beb0cdb156
context_sha256: b001a1804c03988a6f61d0ba056c289d6714dd112032fc433e3ba625e76bca4c
generated_at: 2026-12-14T10:11:04.262952+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/ops/prepare-job.ts

## Purpose
Shared helpers for scheduled jobs: what gets installed before a job runs (`prepareJob`) and how the work itself is executed (`runJobWork`). `run-job.ts` and tests that drive a job through the runner's own path use them. Every job boots the same way the app does, with no per-job opt-in, so a mail built in cron reads like one built in the web process.

## Key elements
- **`prepareJob()`** – Calls `registerModules(enabledModules)` to install every module's event subscriptions, then returns `bootRendering()` to install translations, mail templates and the admin copy overlay. It needs the database because the overlay is read from it. A `connectFirst: false` job skips it.
- **`runJobWork(job)`** – Runs `job.run()` and then `settleOutboxNudges()`, so listeners and the mail they build finish before connections close.
  - With no `job.lease`, it runs the work directly.
  - With a lease, it runs inside `withLease(job.name, job.lease.ttlMs, ...)`, and the settling happens inside the lease.
  - If the lease is already held, it logs `"<name> skipped: another holder already has the lease."` at info level.

## Relationships
- `scripts/ops/run-job.ts` and `tests/integration/ops-webhook-retry-job.test.ts` use these helpers (per the module doc: the runner and tests that drive a job through the runner's path).
- `@kernel/registry` provides `registerModules` and the `JobDeclaration` type. `src/modules.ts` provides `enabledModules`.
- `src/app/boot-rendering.ts` provides `bootRendering`.
- `@kernel/outbox` provides `settleOutboxNudges`.
- `@infrastructure/persistence/lease` provides `withLease`.
- `@infrastructure/adapters/logger` provides `logger`, used for the skipped-run message.

## Notes
- The registration is not opt-in. The source comment says a list a job must remember to fill "has been under-filled three times".
- Registration is required because an event is unheard without subscriptions, and the outbox relay refuses to run with none.
- The lease callback returns `true` so a skipped run can be told apart. `withLease` answers `undefined` for a skipped run, and a job's own result is often `undefined` too.
- Imports mix path aliases (`@kernel/...`, `@infrastructure/...`) with relative paths into `src/` (`../../src/app/...`, `../../src/modules`).
