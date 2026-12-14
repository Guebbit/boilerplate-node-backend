---
source: docker/backup/backup.sh
source_sha256: 87cec6681394adc7a7314e8c9822e2f4121585aef0357f4f3773d019d9d884d7
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T06:48:03.186691+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/backup.sh

## Purpose
Runs one backup cycle for the stack. It dumps the MongoDB database straight into a restic repository, stores the dump's per-collection counts as a small companion snapshot, and mirrors and backs up the media bucket. It then applies the retention policy and reports success or failure through the heartbeat. supercronic runs it on `BACKUP_SCHEDULE`. Design and failure behaviour are documented in `docs/operate/backups.md#one-run`.

## Key elements
- **`RUN_ID` / `WORK`**: `RUN_ID` is a UTC timestamp. Every snapshot of the run gets a `run:<RUN_ID>` tag, so the restore drill can pair a dump with its counts. `WORK` is a temp dir removed on exit by a `trap`.
- **`backup_database`** (steps 1 and 2):
  - Writes the Mongo credentials config with `write_mongo_config`.
  - Runs `mongodump --oplog --archive --numParallelCollections=1` over TLS (`--ssl`, with a CA file) as a restic `--stdin-from-command` backup. It is tagged `db` and stored as `mongodump.archive`. restic rejects the snapshot if the dump exits non-zero, so a partial dump is never kept.
  - The dump's stderr goes to `$WORK/dump.log`. The log is echoed to stderr, and `count_lines` turns it into `counts.tsv`. If no collections were reported, the run fails.
  - `counts.tsv` is backed up as a separate snapshot tagged `counts`.
- **`backup_files`** (step 3): if `$MEDIA_ENDPOINT` is set, runs `rclone sync` of the media bucket into `MEDIA_MIRROR_DIR` through `s3_rclone`, then backs that folder up with the tag `files`. Otherwise it logs "no files to back up" and returns.
- **`forget_old`** (step 4): runs `restic forget` with `--group-by host,paths` and the `BACKUP_KEEP_HOURLY`, `BACKUP_KEEP_DAILY`, `BACKUP_KEEP_WEEKLY` and `BACKUP_KEEP_MONTHLY` knobs. The defaults are 24, 7, 4 and 6. It is skipped when `BACKUP_PRUNE=false`.
- **`backup_run`**: the ordered driver. It does nothing ("dormant") if `$RESTIC_REPOSITORY` is empty. Otherwise it calls `ensure_repository`, then `backup_database` (unless `BACKUP_DATABASE=false`), `backup_files` and `forget_old`.
- The last line, `run_job backup backup_run`, wraps the run with the heartbeat (green on success, red with a reason on failure).

## Relationships
No graph neighbors are listed. The script sources a shared helper library from `/usr/local/lib/backup/` and uses these helpers from it: `restic_run`, `ensure_repository`, `write_mongo_config`, `count_lines`, `s3_rclone`, `log` and `run_job`. It also uses environment variables such as `MONGO_*`, `MEDIA_*` and `BACKUP_HOST`. Its comments mention a weekly `prune` that reclaims space after `forget`.

## Notes
- The dump is deliberately not gzipped, because restic deduplicates raw bytes.
- `forget` groups by `host,paths`, not by tag. The per-run tag therefore doesn't split the dump, counts and files into separate histories. Each of the three keeps its own history.
- `forget` only drops snapshot references. Disk space is reclaimed only when the weekly `prune` runs.
- The Database Tools use `--ssl`, whereas `mongosh` uses `--tls`.
