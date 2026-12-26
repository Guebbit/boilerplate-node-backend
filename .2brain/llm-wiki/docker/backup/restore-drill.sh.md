---
source: docker/backup/restore-drill.sh
source_sha256: b7a8ea74036488fba5b51cbd101e05af7a5cbf257f5df528cc9c4278550db327
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:23:31.745223+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/restore-drill.sh

## Purpose

A restore drill that proves the latest backup can actually be restored and reports how long that took (the downtime on a bad day). It restores into throwaway targets only, never a live database, and exits 0 only if every step passes. Design notes are referenced at `docs/operate/backups.md#the-restore-drill`.

## Key elements

- **Config vars**: `DRILL_MONGO_HOST` (default `restore-drill-db`), `DRILL_MONGO_PORT` (27017), `DRILL_RESTORE_DIR` (`/restore`). `WORK` is a temp dir removed on exit via `trap`.
- **`fail`**: logs `DRILL FAILED: <reason>` and exits 1.
- **`wait_for_throwaway`**: polls the throwaway Mongo over `/dev/tcp` for up to 60 tries, 1s apart, and fails if it never answers.
- **`latest_snapshot <tag>`**: returns the newest restic snapshot id for the tag and `$BACKUP_HOST`, or empty.
- **`run_tag <snapshot>`**: extracts the snapshot's `run:` tag, which pairs a dump with its counts.
- **`compare_tables <what> <actual> <expected>`**: an awk comparison of `name<TAB>count` files.
  - It skips `local.*` names.
  - Names missing from the restored copy fail.
  - Each name gets a drift allowance of max(5, 1%).
  - A name that was non-empty at backup time but is empty after restore fails.
  - It prints a summary and exits non-zero on any miss.
- **`restore_database`**: streams `mongodump.archive` from `restic dump` into `mongorestore --archive --oplogReplay` against the throwaway host.
- **`compare_counts`**: reads the saved `counts.tsv` from the counts snapshot. It counts the restored copy by running `mongodump --archive=/dev/null` and parsing the output with `count_lines`, then compares the two.
- **`restore_files`**: restores the latest `files` snapshot into `$RESTORE_DIR` with `--verify`. It skips with a log message if there is no snapshot.
- **`restore_media`**: runs only if `DRILL_MEDIA_ENDPOINT` is set and the media mirror directory exists in the restored files.
  - It writes the secret key to a `umask 077` temp file.
  - It runs `s3_rclone ... sync` into the throwaway bucket `$MEDIA_BUCKET`, then `s3_rclone ... check` comparing the mirror with the bucket.
- **`drill`**: the orchestrator. It runs these steps in order:
  1. Fails if `$RESTIC_REPOSITORY` is empty (the message names `BACKUP_REPOSITORY`).
  2. If `BACKUP_DATABASE` is true (the default): finds the db snapshot and its run tag, finds the matching `counts,<run>` snapshot, waits for the throwaway Mongo, then restores and compares counts.
  3. If `DRILL_RESTORE_FILES` is true (the default): runs the files and media restores.
  4. Runs `restic check --read-data-subset` (`DRILL_CHECK_SUBSET`, default `10%`).
- The script's final line logs `DRILL PASSED` with the elapsed `SECONDS`.

## Relationships

Sources `/usr/local/lib/backup/common.sh` and depends on helpers and variables it provides: `log`, `restic_run`, `count_lines`, `s3_rclone`, `BACKUP_HOST`, `RESTIC_REPOSITORY`, `MEDIA_MIRROR_DIR` and `MEDIA_BUCKET`. It needs the `restic`, `jq`, `mongorestore`, `mongodump` and rclone tooling on the path. No graph neighbors are listed.

## Notes

- The throwaway Mongo is expected to have no auth and no published port. The script has no safeguard beyond the host and port defaults, so pointing `DRILL_MONGO_HOST` at a live instance would restore into it.
- The counts snapshot is looked up with a single `--tag "counts,$run"`, because restic ANDs tags within one flag and ORs separate `--tag` flags.
- The media step reads its credentials from `DRILL_MEDIA_*` variables. These belong to the throwaway Garage server, not the live one.
- The script has no `set -e` of its own, so it relies on explicit `|| fail` handling (and possibly on `common.sh`, which isn't shown).
