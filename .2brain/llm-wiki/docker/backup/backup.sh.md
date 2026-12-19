---
source: docker/backup/backup.sh
source_sha256: 87cec6681394adc7a7314e8c9822e2f4121585aef0357f4f3773d019d9d884d7
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T05:56:04.835540+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/backup.sh

## Purpose
Runs one backup cycle for the stack: it streams a MongoDB dump into a restic repository, snapshots the dump's per-collection counts, mirrors and backs up the media bucket, then applies the retention policy. It finishes by reporting success or failure (with the reason) to a heartbeat. supercronic runs it on `BACKUP_SCHEDULE`. Design and failure behaviour are documented in `docs/operate/backups.md#one-run`.

## Key elements
- **`RUN_ID` / `WORK`**: `RUN_ID` is a UTC timestamp. Every snapshot of the run carries it as a `run:<id>` tag, so a drill can pair a dump with its counts. `WORK` is a temp dir removed on exit by a `trap`.
- **`backup_database`** (steps 1 and 2):
  - Writes the Mongo config with `write_mongo_config`.
  - Runs `mongodump` with `--ssl`, `--oplog`, `--archive` to stdout and `--numParallelCollections=1`.
  - Pipes the dump to `restic backup --stdin-from-command` as `mongodump.archive`, tagged `db`. restic refuses the snapshot if the command exits non-zero, so a partial dump is never kept.
  - The dump's stderr goes to `dump.log` and is echoed back to stderr.
  - `count_lines` turns the log's "done dumping" lines into `counts.tsv`. The run fails if that file is empty.
  - Backs up `counts.tsv` as a second snapshot tagged `counts`.
- **`backup_files`** (step 3):
  - If `$MEDIA_ENDPOINT` is set, runs `rclone sync` of the media bucket into `MEDIA_MIRROR_DIR` through `s3_rclone`, then backs up that directory with the tag `files`.
  - With no media configured it logs "no files to back up" and returns.
- **`forget_old`** (step 4): runs `restic forget --group-by host,paths` with the keep knobs `BACKUP_KEEP_HOURLY` (default 24), `BACKUP_KEEP_DAILY` (7), `BACKUP_KEEP_WEEKLY` (4) and `BACKUP_KEEP_MONTHLY` (6). It is skipped when `BACKUP_PRUNE=false`.
- **`backup_run`**: the orchestrator.
  - If `$RESTIC_REPOSITORY` is empty, it logs that backups are dormant and returns success.
  - Otherwise it calls `ensure_repository`, then `backup_database` (unless `BACKUP_DATABASE=false`), `backup_files` and `forget_old`.
- **`run_job backup backup_run`**: the last line. It wraps the run and drives the heartbeat.

## Relationships
No graph neighbors. The file sources a shared helper library at a path given in its `source` line, and relies on it for `restic_run`, `ensure_repository`, `write_mongo_config`, `s3_rclone`, `count_lines`, `log`, `run_job` and the `MONGO_*`, `MEDIA_*` and `BACKUP_HOST` variables. A comment says the weekly `prune` that reclaims space runs in a separate maintenance script.

## Notes
- The dump is deliberately not gzipped, because restic deduplicates raw bytes.
- `forget` only drops snapshots from the history. Space is reclaimed by the weekly `prune` in the maintenance script.
- `--group-by host,paths` keeps the dump, counts and files as separate groups with their own histories. The `run:` tag must not split them further.
- `--oplog` gives a consistent dump across collections while writes continue. It only works for full dumps.
- The Database Tools use `--ssl`, whereas mongosh uses `--tls`.
