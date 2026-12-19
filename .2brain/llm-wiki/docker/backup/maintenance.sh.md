---
source: docker/backup/maintenance.sh
generated_at: 2026-12-19T04:18:58.744808+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/maintenance.sh

## Purpose
Weekly repository upkeep script, run by supercronic on `BACKUP_CHECK_SCHEDULE`. It optionally prunes the restic repository to reclaim space that `forget` released. It then runs an integrity check that reads a slice of the stored data. Each run reads a different slice, so a corrupted pack is found well before a restore needs it. Design notes are in `docs/operate/backups.md#integrity-check`.

## Key elements
- `maintain()`:
  - Returns 0 after logging "dormant" if the repository variable is empty. The script tests the restic repository environment variable, and the log message names `BACKUP_REPOSITORY`.
  - Runs `restic_run prune` only when `BACKUP_PRUNE` is `true`. It defaults to `true` when unset.
  - Runs `restic_run check --read-data-subset=<N>`, with `BACKUP_CHECK_SUBSET` defaulting to `5%`.
- `run_job maintenance maintain`: the entry point. It wraps `maintain` as a job named `maintenance`.

## Relationships
No graph neighbors. The script sources `/usr/local/lib/backup/common.sh`. That file supplies `log`, `restic_run` and `run_job`, none of which are defined here. The header comment says a failure pings the same heartbeat red, and the next good backup turns it green again. That heartbeat handling is not visible in this file.

## Notes
- Set `BACKUP_PRUNE=false` for an append-only repository, because such a repository refuses `prune`.
- With an empty repository setting, the job does nothing and returns success.
- Because `restic_run prune` runs before `check`, a failing prune may prevent the check from running. This depends on how `restic_run` and `run_job` handle errors, which this file does not show.
