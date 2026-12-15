---
source: docker/backup/restore-drill.sh
generated_at: 2026-12-14T09:36:33.675648+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/restore-drill.sh

## Purpose
A bash script that proves the latest backup can be restored and measures how long it takes. It restores the newest database snapshot into a throwaway Mongo, compares collection counts with those saved at backup time, restores and verifies the files snapshot, optionally loads the media mirror into a throwaway bucket, and runs a partial `restic check`. It exits 0 only if every step passes, and never touches a live database. The final log line reports elapsed time as the expected downtime on a bad day. Design notes are in `docs/operate/backups.md#the-restore-drill`.

## Key elements
- **Config variables**: `DRILL_MONGO_HOST` (default `restore-drill-db`), `DRILL_MONGO_PORT` (27017), `DRILL_RESTORE_DIR` (`/restore`). A temp dir `WORK` is removed on exit.
- `fail`: logs `DRILL FAILED: <reason>` and exits 1.
- `wait_for_throwaway`: polls the throwaway Mongo over TCP (`/dev/tcp`) for up to 60 tries, one second apart.
- `latest_snapshot <tag>`: returns the newest restic snapshot id for the host and tag, or empty.
- `run_tag <snapshot>`: returns the snapshot's `run:` tag, which pairs a dump with its counts snapshot.
- `compare_tables <what> <actual> <expected>`: an awk comparison of `name<TAB>count` files.
  - Allows drift of max(5, 1%) per collection.
  - Skips names starting with `local.`.
  - Fails on a missing collection, or on a collection that was non-empty at backup and is empty in the restore.
- `restore_database` (step 1): pipes `restic dump <snap> mongodump.archive` into `mongorestore --archive --oplogReplay`.
- `compare_counts` (step 2): fetches `counts.tsv` from the counts snapshot, counts the restored copy via `mongodump --archive=/dev/null` and `count_lines`, then compares.
- `restore_files` (step 3): `restic restore --verify` of the latest `files` snapshot. Skips if there is none.
- `restore_media` (step 3b): runs only if `DRILL_MEDIA_ENDPOINT` is set and the restored files contain `MEDIA_MIRROR_DIR`. It runs `rclone sync` into the throwaway bucket, then `rclone check`, through `s3_rclone`.
- `drill`: orchestrates the steps, then runs `restic check --read-data-subset` (`DRILL_CHECK_SUBSET`, default `10%`).

## Relationships
This file has no graph neighbors. It is a standalone entry-point script and is not linked to other files in the dependency graph.

## Notes
- It sources a shared helper script at `/usr/local/lib/backup/common.sh`, which is not defined here. That script must provide `log`, `restic_run`, `s3_rclone`, `count_lines`, `BACKUP_HOST`, `RESTIC_REPOSITORY`, `MEDIA_MIRROR_DIR` and `MEDIA_BUCKET`.
- It also needs the `restic`, `mongorestore`, `mongodump`, `jq`, `awk` and `rclone` tools. The throwaway Mongo (and optionally a throwaway Garage S3) is expected to be provided externally, for example by compose.
- Toggles: `BACKUP_DATABASE` and `DRILL_RESTORE_FILES` (both default `true`) skip the database and file/media phases respectively.
- The counts snapshot is found with `--tag "counts,$run"`. In restic, a comma inside one `--tag` means AND, while separate `--tag` flags mean OR.
- The throwaway Mongo is assumed to have no auth and no published port. The media key is written to a `umask 077` temp file.
- The `restic check` only reads a subset of the data by default (10%), so it is a sample and not a full integrity check.
- Fails immediately if `RESTIC_REPOSITORY` is empty.
- `wait_for_throwaway` is a fallback. Per its comment, the compose healthcheck is the real readiness gate.
