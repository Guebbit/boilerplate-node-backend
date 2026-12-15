---
source: src/app/jobs.ts
source_sha256: 3094254976565341d2bea0749e55863b0387c460cf4f74fd7703103d64b4157b
context_sha256: 1ea56f852c03d74f777e6d7d10301b30c6480219300b9bd17974197031a4f962
generated_at: 2026-12-14T10:26:46.434310+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/jobs.ts

## Purpose
Declares the scheduled jobs that belong to no module: the upload (quarantine) reaper, the orphaned-image sweep, and the outbox backstop. Jobs owned by a module are declared on that module's manifest (`AppModule.jobs`) instead. See `docs/reference/ops.md#scheduled-jobs`.

## Key elements
- `appJobs: readonly JobDeclaration[]` is the only export. Each entry spreads static metadata from `appJobData` (imported from `./jobs.generated`) and adds a `run` function:
  - **`reapQuarantine`**: computes a cutoff from `imageConfig().NODE_QUARANTINE_RETENTION_HOURS * HOUR_MS`, calls `reapDirectory(quarantineRoot(), cutoff, 'Quarantine')`, then logs the `checked` and `reaped` counts. Sets `connectFirst: false`.
  - **`reapOrphanedImages`**: calls `reapOrphanedImages(...)` with the image target keys from `resolveImageTargets(enabledModules)`.
  - **`sweepOutbox`**: calls `relayOutbox()` and logs the result as `outbox: sweep finished`.

## Relationships
- `@kernel/registry`: provides the `JobDeclaration` type and `resolveImageTargets`.
- `src/modules.ts` (`enabledModules`): the modules whose image targets decide which targets the orphan sweep covers.
- `@kernel/outbox`: `relayOutbox` is the outbox backstop sweep.
- `@infrastructure/adapters/*`:
  - `filesystem`: `reapDirectory`.
  - `image-store`: `quarantineRoot`.
  - `config`: `imageConfig`.
  - `orphaned-images`: `reapOrphanedImages`.
  - `logger`: `logger`.
- `@domain-primitives/time`: `HOUR_MS`.
- The graph also lists `scripts/docs/generate-jobs.ts`, `scripts/ops/run-job.ts`, `src/app/process-boot.ts`, `tests/cross-cutting/scheduled-jobs.test.ts` and `tests/support/drain.ts`. Their link to this file is not visible in its content.

## Notes
- Job metadata lives in `jobs.generated`, not here. This file supplies only the `run` behavior, plus `connectFirst` for the quarantine job.
- `connectFirst: false` on the quarantine reaper is intentional. The comment says the sweep never touches Mongo and only the outcome record does. The other two jobs do not set it.
- The quarantine retention window is meant to be long enough that a broker outage across a normal maintenance window loses nothing.
