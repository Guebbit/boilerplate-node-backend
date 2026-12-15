---
source: docker/backup/maintenance.sh
generated_at: 2026-12-14T09:36:16.593187+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/maintenance.sh

## Purpose
Weekly repository upkeep script, run by supercronic on `BACKUP_CHECK_SCHEDULE`. It optionally prunes the restic repository and then verifies a rotating slice of the stored data, so a corrupted pack is found well before a restore is needed. A failure pings the same heartbeat red, and the next good backup turns it green again. Design notes live in `docs/operate/backups.md#integrity-check`.

## Key elements
- `maintain()`: the single job function.
  - If `$RESTIC_REPOSITORY` is empty, it logs that `BACKUP_REPOSITORY` is empty ("dormant") and returns 0.
  - If `BACKUP_PRUNE` is `true` (the default), it runs `restic_run prune` to reclaim space that `forget` released.
  - It then runs `restic_run check --read-data-subset=<BACKUP_CHECK_SUBSET>` (default `5%`).
- `run_job maintenance maintain`: the script's entry point. It hands `maintain` to the shared job runner under the name `maintenance`.

## Relationships
- Sources a shared helper script, `common.sh`, which supplies `log`, `restic_run` and `run_job`. This script calls those functions but does not define them.
- The graph lists no other neighbors. Scheduling by supercronic is described only in the header comment.

## Notes
- Set `BACKUP_PRUNE=false` for an append-only repository, since such a repository refuses `prune`.
- `--read-data-subset` reads a different slice of the data on each run, so coverage accumulates over successive weekly runs rather than in one pass.
- Configuration comes from environment variables: `BACKUP_PRUNE`, `BACKUP_CHECK_SUBSET`, `BACKUP_CHECK_SCHEDULE` and `$RESTIC_REPOSITORY`. The message mentions `BACKUP_REPOSITORY`, but the code tests `$RESTIC_REPOSITORY`. Presumably `common.sh` maps one to the other, but this file does not show that.
