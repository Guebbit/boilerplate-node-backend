---
source: docker/backup/maintenance.sh
source_sha256: e17d1ac6cbb7d5f2d8fa80d8dae9aa65a059b3176bd91aad769a27273ece6526
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:23:13.821554+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/maintenance.sh

## Purpose
Weekly repository upkeep script, run by supercronic on the `BACKUP_CHECK_SCHEDULE` schedule. It optionally prunes the restic repository, then verifies a slice of the stored data. Each run reads a different slice, so a corrupted pack is found well before a restore is needed. Design notes are in `docs/operate/backups.md#integrity-check`.

## Key elements
- `maintain()`: the job body.
  - Returns 0 and logs "dormant" if `$RESTIC_REPOSITORY` is empty. The log message names `BACKUP_REPOSITORY`.
  - Runs `restic_run prune` unless `BACKUP_PRUNE` is set to something other than `true`. It defaults to `true`.
  - Runs `restic_run check --read-data-subset=<BACKUP_CHECK_SUBSET>`, which defaults to `5%`.
- `run_job maintenance maintain`: the script's entry point. It wraps `maintain` under the job name `maintenance`.

## Relationships
No graph neighbors. The script sources a shared helper, `/usr/local/lib/backup/common.sh`, which is outside the dependency graph. It gets `log`, `restic_run`, `run_job` and `$RESTIC_REPOSITORY` from there. Their definitions are not visible in this file.

## Notes
- Set `BACKUP_PRUNE=false` for an append-only repository, because such a repository refuses `prune`.
- A failure pings the same heartbeat red. The next good backup turns it green again.
- Because `prune` runs before `check` in `maintain()`, a prune failure may keep the check from running. This depends on how `restic_run` and `run_job` handle errors, and that code is not shown here.
