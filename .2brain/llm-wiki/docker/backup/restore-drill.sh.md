---
source: docker/backup/restore-drill.sh
source_sha256: b7a8ea74036488fba5b51cbd101e05af7a5cbf257f5df528cc9c4278550db327
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:13:07.162119+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/restore-drill.sh

## Purpose
A Bash script that proves the latest backup can actually be restored and reports how long that took (the expected downtime on a bad day). It restores into throwaway targets only and never touches a live database. It exits 0 only if every step passes. The design is documented in `docs/operate/backups.md#the-restore-drill`.

## Key elements
- **Setup**: sources a shared helper script, `/usr/local/lib/backup/common.sh` (the path inside the container). It reads `DRILL_MONGO_HOST` (default `restore-drill-db`), `DRILL_MONGO_PORT` (default `27017`) and `DRILL_RESTORE_DIR` (default `/restore`). It creates a temp `WORK` dir, which an `EXIT` trap removes.
- `fail` — logs `DRILL FAILED: …` and exits 1.
- `wait_for_throwaway` — polls the throwaway Mongo over `/dev/tcp` for up to 60 tries, 1 second apart, and fails if it never answers.
- `latest_snapshot <tag>` — returns the newest restic snapshot id for the backup host and tag, or an empty string.
- `run_tag <snapshot>` — extracts the snapshot's `run:` tag, which pairs a dump with its counts snapshot.
- `compare_tables <what> <actual> <expected>` — an awk comparison of `name<TAB>count` files.
  - Names starting with `local.` are skipped.
  - The allowed drift is max(5, 1%) per name.
  - A missing name fails.
  - A name that was non-empty at backup time but is empty now fails.
  - It prints a summary line and exits non-zero on any miss.
- `restore_database` — streams `mongodump.archive` from `restic dump` into `mongorestore --archive --oplogReplay`. On failure it prints the last 20 log lines.
- `compare_counts` — restores `counts.tsv` from the counts snapshot. It counts the restored copy by running `mongodump --archive=/dev/null` and parsing the output with `count_lines`, then compares the two.
- `restore_files` — restores the latest `files` snapshot into `RESTORE_DIR` with `--verify`. It skips with a log message if there is no snapshot.
- `restore_media` — runs only if `DRILL_MEDIA_ENDPOINT` is set and the media mirror directory (`MEDIA_MIRROR_DIR`) exists in the restored files.
  - It writes the throwaway secret key to a file created under `umask 077`.
  - It runs `rclone sync` to load the mirror into the bucket named by `$MEDIA_BUCKET` on the throwaway S3 server.
  - It then runs `rclone check` to compare the mirror with the bucket.
- `drill` — orchestrates the run:
  - It requires a non-empty `$RESTIC_REPOSITORY`.
  - If `BACKUP_DATABASE` is true (the default), it finds the latest `db` snapshot and its matching counts snapshot (tags `counts,<run>`), waits for the throwaway Mongo, restores the dump, and compares counts.
  - If `DRILL_RESTORE_FILES` is true (the default), it restores the files, then the media.
  - Finally it runs `restic check --read-data-subset` with `DRILL_CHECK_SUBSET` (default `10%`).
- The last line logs `DRILL PASSED` with the elapsed time, taken from bash's `SECONDS` variable.

## Relationships
This file has no graph neighbors. It depends at runtime on the shared helper script it sources, which provides `log`, `restic_run`, `count_lines`, `s3_rclone`, `RESTIC_REPOSITORY`, `BACKUP_HOST`, `MEDIA_MIRROR_DIR` and `MEDIA_BUCKET`. Its inputs are snapshots in the restic repository written by the backup job: a `db` snapshot, a `counts` snapshot and a `files` snapshot. External tools are `restic`, `mongorestore`, `mongodump`, `rclone`, `jq` and `awk`.

## Notes
- The throwaway Mongo must be a separate instance with no auth, and the script assumes it is reachable at `DRILL_MONGO_HOST`. The compose healthcheck is the real readiness gate. `wait_for_throwaway` is only a TCP connect.
- Count comparison is deliberately tolerant. The oplog replay lands writes made after the dump started, so counts can differ slightly.
- restic ANDs tags inside one `--tag a,b` and ORs separate `--tag` flags. The counts lookup relies on this.
- The script has no `set -e` of its own. It relies on explicit `fail` calls (and whatever the sourced helper sets).
- `restore_media` is silently skipped when `DRILL_MEDIA_ENDPOINT` is unset. The throwaway bucket credentials come from `DRILL_MEDIA_ACCESS_KEY_ID` and `DRILL_MEDIA_SECRET_KEY`.
