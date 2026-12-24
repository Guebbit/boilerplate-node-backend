---
source: docker/backup/maintenance.sh
source_sha256: e17d1ac6cbb7d5f2d8fa80d8dae9aa65a059b3176bd91aad769a27273ece6526
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T04:12:08.288502+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/maintenance.sh

## Purpose
Weekly repository upkeep script, run by supercronic on the `BACKUP_CHECK_SCHEDULE` schedule. It optionally prunes the restic repository to reclaim space released by `forget`. It then runs `restic check` on a rotating slice of the stored data, so a corrupted pack is found long before a restore is needed. If it fails, it pings the same heartbeat red. The next good backup turns the heartbeat green again. The design is documented in `docs/operate/backups.md#integrity-check`.

## Key elements
- `source` of the shared helper library: loads the helpers used below (`log`, `restic_run`, `run_job`). The script expects `$RESTIC_REPOSITORY` to be set by that library or the environment.
- `maintain()`: the job body.
  - If `$RESTIC_REPOSITORY` is empty, it logs that `BACKUP_REPOSITORY` is empty (dormant) and returns 0.
  - If `BACKUP_PRUNE` is `true` (the default), it runs `restic_run prune`.
  - It then runs `restic_run check --read-data-subset=<subset>`, where the subset is `BACKUP_CHECK_SUBSET` (default `5%`).
- `run_job maintenance maintain`: the entry point. It runs `maintain` as a job named `maintenance`.

## Relationships
No graph neighbors. The script depends on a shared helper library sourced at runtime, and on supercronic to invoke it.

## Notes
- Set `BACKUP_PRUNE=false` for an append-only repository, because such a repository refuses `prune`.
- Each run checks a different slice of the data, so coverage builds up over repeated runs.
- An empty repository setting makes the job a no-op that exits successfully.
