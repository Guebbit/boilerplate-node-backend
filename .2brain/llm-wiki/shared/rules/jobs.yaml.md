---
source: shared/rules/jobs.yaml
source_sha256: 82d1151a376a62a965c8ac398bb665c0df590c813dd2c8d59c617f96e1510962
context_sha256: f2d9702680669be13175c07f5ab3ff9d994549305f71f1bf8e2e01ea001d7037
generated_at: 2026-12-14T07:33:19.376339+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/jobs.yaml

## Purpose
Declares the kernel's own scheduled jobs as data: the ones that belong to no module. A module's jobs live in its own module manifest under `jobs:` with the same fields. This file is not read at boot. `npm run regenerate` turns it into a generated TypeScript jobs file and, together with module jobs, into `docker/crontab`.

## Key elements
Each entry under `jobs:` is keyed by the handle the generated TypeScript exports it under (by convention the camelCase of `name`). Fields: `name`, `schedule` (cron, UTC), `summary`, and optional `staleAfter`.

- `reapQuarantine` (`reap:quarantine`, `0 2 * * *`): deletes quarantined upload files past their retention window.
- `reapOrphanedImages` (`reap:orphaned-images`, `3 2 * * *`): deletes a stored image or thumbnail that no document names, once it is over an hour old.
- `sweepOutbox` (`sweep:outbox`, every minute): publishes every due outbox event. It is the backstop for the writer's own after-commit nudge, so it only carries what a crash or a retry backoff left behind. `staleAfter: 1800`.

## Relationships
- `shared/rules/outbox.yaml`: `sweepOutbox` is the backstop relay for the outbox events described there. The writer already nudges a relay after commit, and this job picks up whatever that missed.

## Notes
- This file holds only scheduling data. What each job runs, its lease, and what it needs booted stay in code in `src/app/jobs.ts`.
- Do not hand-edit the generated outputs (the generated TypeScript jobs file, `docker/crontab`). Edit the YAML and run `npm run regenerate`.
- `staleAfter` is in seconds without a success before the stale-job alerts fire. The default is 2 days, and `none` opts out. A job that does not run daily should declare it as more than its lease plus two intervals. Only `sweepOutbox` does so here, because the other two run daily.
