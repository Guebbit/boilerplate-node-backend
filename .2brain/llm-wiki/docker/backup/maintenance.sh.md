---
source: docker/backup/maintenance.sh
generated_at: 2026-12-14T06:49:11.922166+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/maintenance.sh

## Purpose
Weekly repository upkeep script, run by supercronic on the `BACKUP_CHECK_SCHEDULE` schedule. It optionally prunes the restic repository to reclaim space that `forget` released, then runs `restic check` on a rotating slice of the stored data. This surfaces corrupted packs weeks before a restore would need them. A failure pings the same heartbeat red, and the next good backup turns it green again. Design notes are in `docs/operate/backups.md#integrity-check`.

## Key elements
- **`maintain()`**: the job body.
  - If the repository variable (`BACKUP_REPOSITORY`, per the log message) is empty, it logs "BACKUP_REPOSITORY is empty: dormant" and returns 0.
  - If `BACKUP_PRUNE` is `true` (the default), it runs `restic_run prune`.
  - It then runs `restic_run check --read-data-subset=<BACKUP_CHECK_SUBSET>`. The subset defaults to `5%`.
- **`run_job maintenance maintain`**: the entry point. It wraps `maintain` as a job named `maintenance`.

## Relationships
The graph lists no neighbors. The script sources `/usr/local/lib/backup/common.sh`, which supplies `log`, `restic_run` and `run_job`. None of these are defined in this file.

## Notes
- Set `BACKUP_PRUNE=false` for an append-only repository, because such a repository refuses `prune`.
- Each check reads a different slice of the data, so coverage builds up over repeated runs rather than in one pass.
- If `prune` fails, `check` does not run.
- Configuration comes from the environment: `BACKUP_PRUNE`, `BACKUP_CHECK_SUBSET` and `BACKUP_CHECK_SCHEDULE`. The last one is used by the scheduler, not by this script.
