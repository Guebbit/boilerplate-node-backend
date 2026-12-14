---
source: docker/backup/restore-drill.sh
generated_at: 2026-12-14T06:49:30.514778+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/restore-drill.sh

## Purpose
A restore drill that proves the latest backup can actually be restored and reports how long that took (the "downtime on a bad day"). It restores into throwaway targets only and never touches a live database. It exits 0 only if every step passes. Design notes live in `docs/operate/backups.md#the-restore-drill`.

## Key elements
- **Config**: `DRILL_HOST`/`DRILL_PORT` (from `DRILL_MONGO_HOST`/`DRILL_MONGO_PORT`, default `restore-drill-db:27017`), `RESTORE_DIR` (`DRILL_RESTORE_DIR`, default `/restore`), and a temp `WORK` dir removed on exit.
- `fail`: logs `DRILL FAILED: …` and exits 1.
- `wait_for_throwaway`: polls the throwaway Mongo over TCP for up to 60 tries, one second apart.
- `latest_snapshot <tag>`: returns the newest restic snapshot id for the host and tag, or empty.
- `run_tag <snapshot>`: returns the snapshot's `run:` tag, which pairs a dump with its counts snapshot.
- `compare_tables <what> <actual> <expected>`: an awk comparison of `name<TAB>count` files.
  - It allows drift of max(5, 1%) per name.
  - It fails on a missing name, or on a count that dropped to 0 when a nonzero count was expected.
  - It skips `local.*` names and exits nonzero on any miss.
- `restore_database`: pipes `restic dump … mongodump.archive` into `mongorestore --archive --oplogReplay`.
- `compare_counts`: dumps `counts.tsv` from the counts snapshot as the expected counts. It counts the restored copy by running `mongodump --archive=/dev/null` and parsing the output with `count_lines`, then compares the two.
- `restore_files`: restores the latest `files` snapshot into `RESTORE_DIR` with `--verify`. It skips with a log message if there is no such snapshot.
- `restore_media`: runs only if `DRILL_MEDIA_ENDPOINT` is set and the media mirror exists in the restored files. It uses `rclone sync` to load the mirror into a throwaway S3 bucket, then `rclone check` to compare. The key goes through a `umask 077` temp file.
- `drill`: the orchestrator.
  - It requires a non-empty repository setting (the script checks the `RESTIC_REPOSITORY` variable).
  - **Database branch**: runs unless `BACKUP_DATABASE` is false. It finds the latest `db` snapshot, finds the matching `counts,<run>` snapshot, then waits for the throwaway Mongo, restores and compares counts.
  - **Files branch**: runs unless `DRILL_RESTORE_FILES` is false. It runs `restore_files` and then `restore_media`.
  - **Repository check**: always runs `restic check --read-data-subset` with `DRILL_CHECK_SUBSET` (default `10%`).
- The last line logs `DRILL PASSED` with the elapsed time from bash's built-in `SECONDS` counter.

## Relationships
It sources a shared helper script, `common.sh`, from the backup library directory. That helper is expected to supply `log`, `restic_run`, `count_lines`, `s3_rclone`, `BACKUP_HOST`, `MEDIA_MIRROR_DIR`, `MEDIA_BUCKET` and the repository variable. Its contents are not shown here. No graph neighbors are listed for this file.

## Notes
- The throwaway Mongo is assumed to have no auth and no published port. The script comment says it must never be the live one.
- Drift tolerance exists because the dump window and oplog replay can shift counts slightly.
- In restic, tags joined in one `--tag a,b` are ANDed, while separate `--tag` flags are ORed. The script relies on the AND form to find the counts snapshot.
- The throwaway bucket and key are constants of the throwaway Garage server (`restore-drill-media`), not the live one.
- `wait_for_throwaway` is only a backstop for runs without a compose healthcheck.
