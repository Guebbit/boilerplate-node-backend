---
source: docker/backup/restore-drill.sh
generated_at: 2026-12-19T04:19:17.056737+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/restore-drill.sh

## Purpose

A shell script that proves the latest backup can be restored and reports how long that took. It restores the newest database snapshot into a throwaway Mongo instance and checks collection counts against those saved at backup time. It also restores the files snapshot and, if that snapshot contains the media mirror, loads it into a throwaway bucket and compares the two. It finishes with a partial `restic check`. It exits 0 only if every step passes. It never touches a live database. The elapsed time is printed as the expected downtime on a bad day. The design is documented in `docs/operate/backups.md#the-restore-drill`.

## Key elements

- **Config variables**: `DRILL_MONGO_HOST` (default `restore-drill-db`), `DRILL_MONGO_PORT` (27017), `DRILL_RESTORE_DIR` (`/restore`). `WORK` is a temp dir removed on exit via `trap`.
- `fail`: logs `DRILL FAILED: <reason>` and exits 1.
- `wait_for_throwaway`: polls the throwaway Mongo over `/dev/tcp` for up to 60 tries, one second apart, and fails if it never answers.
- `latest_snapshot <tag>`: returns the newest restic snapshot ID for the configured backup host and tag, or an empty string.
- `run_tag <snapshot>`: extracts the snapshot's `run:` tag, which pairs a dump with its counts.
- `compare_tables <what> <actual> <expected>`: an awk comparison of `name<TAB>count` files.
  - It skips `local.*` names.
  - It allows drift of max(5, 1%) per name.
  - A name that is missing, or that went from non-zero to zero, always fails.
  - It prints per-name results and a summary line.
- `restore_database`: streams `mongodump.archive` from `restic dump` into `mongorestore --archive --oplogReplay`.
- `compare_counts`: dumps the counts file from the counts snapshot. It counts the restored copy by running `mongodump --archive=/dev/null` and parsing the output with `count_lines`. Then it calls `compare_tables`.
- `restore_files`: restores the latest `files` snapshot into the restore directory with `--verify`. It skips with a log message if there is no such snapshot.
- `restore_media`: runs only when `DRILL_MEDIA_ENDPOINT` is set and the restored files contain the media mirror directory (`MEDIA_MIRROR_DIR`). It uses `s3_rclone` to `sync` the mirror into the throwaway bucket named by `MEDIA_BUCKET`, then runs `rclone check` to compare. The throwaway key is written to a `umask 077` file.
- `drill`: the orchestrator. It calls the steps above in order, then `restic check --read-data-subset`.
- The script's last line logs `DRILL PASSED` with the elapsed time from the bash `SECONDS` counter.

## Relationships

It sources `/usr/local/lib/backup/common.sh`, which is not among its graph neighbors, so the dependency graph records no other file it interacts with. That file is expected to supply `log`, `restic_run`, `s3_rclone`, `count_lines`, `RESTIC_REPOSITORY`, `BACKUP_HOST`, `MEDIA_MIRROR_DIR` and `MEDIA_BUCKET`. Their definitions are not visible here. The script depends on snapshots tagged `db`, `files` and `counts,run:<id>`, which the backup side produces, and on the external tools `restic`, `jq`, `mongorestore`, `mongodump` and `rclone`.

## Notes

- Control flags: `BACKUP_DATABASE` (default true) gates the database and counts steps. `DRILL_RESTORE_FILES` (default true) gates the files and media steps. `DRILL_CHECK_SUBSET` (default `10%`) sets the `restic check` read-data slice.
- The script fails up front if `RESTIC_REPOSITORY` is empty.
- The throwaway Mongo is assumed to have no auth and no published port. It must be supplied by compose or `docker run`. The TCP wait only covers the case where no compose healthcheck exists.
- The restic tag semantics are intentional. `--tag a,b` means AND, and separate `--tag` flags mean OR. That is why the counts snapshot is looked up with `counts,$run`.
- Count drift is tolerated because a live dump window plus oplog replay can shift counts slightly.
- The `restic dump` output goes to stdout, so the pipelines depend on `log` not writing to stdout.
