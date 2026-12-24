---
source: shared/rules/jobs.yaml
source_sha256: 82d1151a376a62a965c8ac398bb665c0df590c813dd2c8d59c617f96e1510962
context_sha256: 69044df2552a0561feb6ce60f3bfa5f20f8994a44a6d09acaf743c9c6fa9b906
generated_at: 2026-12-24T23:28:15.801153+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/jobs.yaml

## Purpose
Declares the kernel's own scheduled jobs as data — those that belong to no module. A module's jobs live in its `module.yaml` under `jobs:` with the same fields. The file is not read at boot. `npm run regenerate` generates TypeScript from it and, together with module jobs, `docker/crontab`.

## Key elements
Each entry under `jobs:` is keyed by the handle the generated TypeScript exports it under (by convention the camelCase of `name`). Fields: `name`, `schedule` (cron, UTC), `summary`, and optionally `staleAfter`.

- `reapQuarantine` (`reap:quarantine`) — runs daily at 02:00. Deletes quarantined upload files past their retention window.
- `reapOrphanedImages` (`reap:orphaned-images`) — runs daily at 02:03. Deletes a stored image or thumbnail that no document names, once it is over an hour old.
- `sweepOutbox` (`sweep:outbox`) — runs every minute, with `staleAfter: 1800`. Publishes every due outbox event. It is the backstop for the writer's own after-commit nudge, so it only carries events left behind by a crash or a retry backoff.

## Relationships
- Neighbor `shared/rules/metrics.yaml` is the other data file in `shared/rules/`. Nothing in this file references it directly.

## Notes
- What each job runs, its lease, and what it needs booted stay in code, not in this YAML.
- `staleAfter` is the number of seconds without a success before the stale-job alerts fire. It defaults to 2 days, and `none` opts out.
- A job that does not run daily should declare `staleAfter` as more than its lease plus two intervals.
- Edit the YAML and regenerate rather than editing generated output.
