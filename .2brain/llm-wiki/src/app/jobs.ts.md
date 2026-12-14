---
source: src/app/jobs.ts
source_sha256: 3094254976565341d2bea0749e55863b0387c460cf4f74fd7703103d64b4157b
context_sha256: e7e7d23b09df80a90fd146933d812d6107b474368dae3445bccdea30397605c9
generated_at: 2026-12-14T07:36:35.027094+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/jobs.ts

## Purpose
Declares the scheduled jobs that belong to no module: the quarantine (upload) reaper, the orphaned-image sweep, and the outbox backstop. Jobs owned by a module are declared on that module's manifest (`AppModule.jobs`) instead. Operational docs: `docs/reference/ops.md#scheduled-jobs`.

## Key elements
- `appJobs: readonly JobDeclaration[]` is the only export. Each entry spreads static metadata from `appJobData.<name>` (imported from `./jobs.generated`) and adds a `run` function.
  - `reapQuarantine`: resolves `quarantineRoot()`, computes a cutoff of `Date.now() - NODE_QUARANTINE_RETENTION_HOURS * HOUR_MS`, and calls `reapDirectory(root, cutoff, 'Quarantine')`. It logs `checked` and `reaped` counts. Sets `connectFirst: false`.
  - `reapOrphanedImages`: calls `reapOrphanedImages()` with the keys of `resolveImageTargets(enabledModules)`.
  - `sweepOutbox`: calls `relayOutbox()` and logs the result as `outbox: sweep finished`.

## Relationships
- `@kernel/registry`: supplies the `JobDeclaration` type and `resolveImageTargets`.
- `@kernel/outbox`: supplies `relayOutbox`, which the outbox job runs.
- `../modules` (`src/modules.ts`): supplies `enabledModules`, used to work out which image targets exist.
- `@infrastructure/adapters/*`:
  - `logger`: logging.
  - `filesystem`: `reapDirectory`.
  - `config`: `imageConfig`, which provides the retention hours.
  - `image-store`: `quarantineRoot`.
  - `orphaned-images`: `reapOrphanedImages`.
- `@domain-primitives/time`: supplies `HOUR_MS`.
- `scripts/docs/generate-jobs.ts`, `scripts/ops/run-job.ts`, `src/app/process-boot.ts` and `tests/cross-cutting/scheduled-jobs.test.ts` are graph neighbors. Their interaction is not visible in this file, but they presumably consume `appJobs`.

## Notes
- `connectFirst: false` on the quarantine reaper is deliberate. The sweep never touches Mongo, and only recording the job outcome does. The other two jobs don't set it.
- The retention window is a configured number of hours, so a broker outage across a normal maintenance window doesn't lose quarantine files.
