---
source: docker/backup/restore-drill.sh
generated_at: 2026-12-19T05:56:46.905955+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/restore-drill.sh

## Purpose

A restore drill script that proves the latest backup can actually be restored and reports how long the restore took (the downtime on a bad day). It restores into throwaway targets only and never touches a live database. It exits 0 only if every step passes. Design notes are referenced at `docs/operate/backups.md#the-restore-drill`.

## Key elements

- **Configuration**: `DRILL_MONGO_HOST` (default `restore-drill-db`), `DRILL_MONGO_PORT` (default `27017`), `DRILL_RESTORE_DIR` (default `/restore`). A temp dir `$WORK` is removed on exit.
- `fail` — logs `DRILL FAILED: <reason>` and exits 1.
- `wait_for_throwaway` — polls the throwaway Mongo over TCP (`/dev/tcp`) for up to 60 tries, one second apart.
- `latest_snapshot <tag>` — returns the newest restic snapshot id for the host and tag, or empty.
- `run_tag <snapshot>` — extracts the snapshot's `run:` tag, which pairs a dump with its counts.
- `compare_tables <what> <actual> <expected>` — awk comparison of `name<TAB>count` files. It tolerates drift of max(5, 1%) per name. It fails on missing names or on a non-zero expected count that restored as 0. It skips `local.*` names.
- `restore_database` (step 1) — streams `mongodump.archive` from `restic dump` into `mongorestore --archive --oplogReplay`.
- `compare_counts` (step 2) — fetches the saved `counts.tsv`, counts the restored copy via `mongodump --archive=/dev/null`, and compares the two.
- `restore_files` (step 3) — restores the latest `files` snapshot with `restic restore --verify`. It skips if there is none.
- `restore_media` (step 3b) — runs only if `DRILL_MEDIA_ENDPOINT` is set and the media mirror exists in the restored files. It syncs the mirror into a throwaway bucket with `rclone sync` (through `s3_rclone`) and verifies it with `rclone check`.
- `drill` — orchestrates the steps, then runs `restic check --read-data-subset` (default `10%`, via `DRILL_CHECK_SUBSET`).
- The last line logs `DRILL PASSED` with the elapsed time, taken from the shell's built-in `SECONDS` counter.

## Relationships

This file has no graph neighbors. It sources a shared helper, `/usr/local/lib/backup/common.sh`, and relies on these names from it: `log`, `restic_run`, `count_lines`, `s3_rclone`, `BACKUP_HOST`, `RESTIC_REPOSITORY`, `MEDIA_MIRROR_DIR` and `MEDIA_BUCKET`. It also needs the external tools `mongorestore`, `mongodump`, `jq` and `awk`. The restic snapshots it reads (tags `db`, `files`, `counts,<run>`) are produced by the backup side. The throwaway Mongo (and the optional throwaway Garage/S3 for media) must be provided by the environment.

## Notes

- Control flags: `BACKUP_DATABASE` (default true) gates the DB steps. `DRILL_RESTORE_FILES` (default true) gates the files and media steps.
- The script fails fast if `RESTIC_REPOSITORY` is empty (the message cites `BACKUP_REPOSITORY`).
- Within one `--tag a,b` restic ANDs the tags. Separate `--tag` flags are ORed. The counts lookup relies on the AND behavior.
- The DB steps look up the db and counts snapshots and run `wait_for_throwaway` before the restore. A missing snapshot fails the drill. A missing files snapshot is only skipped.
- Counts may legitimately drift slightly because the oplog replay includes writes made after the dump started.
- The throwaway media secret key is written to a file under `$WORK` with `umask 077`.
