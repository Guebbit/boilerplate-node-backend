---
source: docker/backup/backup.sh
generated_at: 2026-12-14T09:35:17.305321+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/backup.sh

## Purpose
Entry script for one backup run, executed by supercronic on `BACKUP_SCHEDULE`. It dumps the MongoDB database into a restic repository, snapshots the per-collection counts from that dump, mirrors the media bucket and backs it up as plain files, and optionally applies retention with `restic forget`. The heartbeat goes green on success, or red with the reason (via `run_job`). Design and failure behaviour are documented in `docs/operate/backups.md#one-run`.

## Key elements
- **`RUN_ID`**: UTC timestamp. Every snapshot of a run carries the tag `run:$RUN_ID`, so a drill can pair a dump with its counts.
- **`WORK`**: temp dir, removed on exit by a trap. It holds the Mongo config, `dump.log` and `counts.tsv`.
- **`backup_database`** (steps 1+2):
  - Writes the Mongo config with `write_mongo_config`.
  - Runs `mongodump` over TLS (`--ssl`) with `--oplog --archive --numParallelCollections=1`, streaming to stdout.
  - restic reads the stream with `--stdin-from-command` (tags `db`, `run:`; filename `mongodump.archive`). It rejects the snapshot if the dump exits non-zero, so a half-written dump is never kept. The dump is not gzipped, so restic can deduplicate the raw bytes.
  - The stderr log is saved to `dump.log` and replayed to stderr. `count_lines` turns it into `counts.tsv`.
  - Fails if no collections were reported.
  - Backs up `counts.tsv` as a second snapshot (tags `counts`, `run:`).
- **`backup_files`** (step 3): if `$MEDIA_ENDPOINT` is set, runs `rclone sync` of `:s3:$MEDIA_BUCKET` into `MEDIA_MIRROR_DIR` via `s3_rclone`, then backs the folder up with tag `files`. Otherwise logs "no files to back up".
- **`forget_old`** (step 4): skipped when `BACKUP_PRUNE=false`. Otherwise runs `restic forget --group-by host,paths` with the keep knobs `BACKUP_KEEP_HOURLY` (24), `BACKUP_KEEP_DAILY` (7), `BACKUP_KEEP_WEEKLY` (4) and `BACKUP_KEEP_MONTHLY` (6).
- **`backup_run`**: orchestrates the steps. It returns early ("dormant") if `$RESTIC_REPOSITORY` is empty. Otherwise it calls `ensure_repository`, runs `backup_database` unless `BACKUP_DATABASE=false`, then `backup_files` and `forget_old`.
- The last line, `run_job backup backup_run`, runs the whole thing under the job wrapper.

## Relationships
This page has no graph neighbors. The script sources a shared helper library at `/usr/local/lib/backup/common.sh` (per the shellcheck hint), which supplies `restic_run`, `ensure_repository`, `write_mongo_config`, `count_lines`, `s3_rclone`, `log` and `run_job`.

## Notes
- `forget` only drops snapshots. Per the comments, space is reclaimed by a weekly `prune` in `maintenance.sh`.
- `--group-by host,paths` keeps the dump, counts and files as separate groups, each with its own history. The `run:` tag deliberately doesn't split them further.
- `mongodump --oplog` is for full dumps only. It keeps collections consistent while writes continue.
- The Database Tools use `--ssl`, whereas mongosh uses `--tls`.
- `rclone sync` also deletes mirror files that are no longer in the bucket.
