---
source: shared/rules/jobs.yaml
source_sha256: 82d1151a376a62a965c8ac398bb665c0df590c813dd2c8d59c617f96e1510962
context_sha256: 270fa87b0a20afb4e1689824dc3a36082794db543f1c91cc06d3bb43497e0566
generated_at: 2026-12-14T10:23:18.244703+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/jobs.yaml

## Purpose
Declares, as data, the kernel's scheduled jobs that belong to no module. A module's own jobs live in its own module definition under `jobs:` with the same fields. The file is not read at boot: `npm run regenerate` turns it into a generated TypeScript jobs file and, together with module jobs, into `docker/crontab`.

## Key elements
Each entry is keyed by the handle the generated TypeScript exports it under (by convention the camelCase of `name`). Fields: `name`, `schedule` (cron, UTC), `summary`, and optional `staleAfter`.

- `reapQuarantine` (`reap:quarantine`): runs daily at 02:00. Deletes quarantined upload files past their retention window.
- `reapOrphanedImages` (`reap:orphaned-images`): runs daily at 02:03. Deletes stored images or thumbnails that no document names, once they are over an hour old.
- `sweepOutbox` (`sweep:outbox`): runs every minute with `staleAfter: 1800`. It is the backstop relay that publishes every due outbox event. The writer already nudges one after commit, so this only carries what a crash or a retry backoff left behind.

## Relationships
- `src/modules/account/module.ts` is the only listed graph neighbor. The file content shows no direct reference to it. It is related only through the shared job-declaration mechanism: a module's own jobs are declared in its module definition, not here.

## Notes
- This file is data only. What a job runs, its lease and its boot requirements stay in code (`src/app/jobs.ts`). Edits need `npm run regenerate` to take effect.
- `staleAfter` is the number of seconds without a success before the stale-job alerts fire. The default is 2 days, and `none` opts out. A job that does not run daily should declare it, set to more than its lease plus two intervals.
- The two reap jobs rely on the default `staleAfter` because they run daily.
