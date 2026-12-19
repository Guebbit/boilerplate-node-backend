---
source: docker/backup/common.sh
source_sha256: fc26bc50ffd341e9bf81bdfff250f1dabd4c7bcbddaaa7019d84059cc3f415ad
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T04:18:49.989962+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/common.sh

## Purpose
Shared Bash library sourced (never run directly) by the backup scripts. It sets defaults for the `BACKUP_*` configuration knobs, exports restic's environment, and loads the repository credentials. It also provides logging, secret-file reading, a heartbeat to an off-host Gatus endpoint, a job wrapper, S3 and MongoDB helpers, and a parser for per-collection document counts. Design docs are in `docs/operate/backups.md`.

## Key elements
- **Environment setup (runs on source):** enables `set -euo pipefail`. Exports `RESTIC_REPOSITORY` (from `BACKUP_REPOSITORY`), `RESTIC_PASSWORD_FILE` and `RESTIC_CACHE_DIR`. If the file at `BACKUP_REPOSITORY_ENV_FILE` is non-empty (default `/run/secrets/restic_repository_env`), it is sourced with `set -a`, so its `NAME=value` lines are exported. Those lines hold the REST or S3 credentials.
- **Defaults:** `BACKUP_HOST` (falls back to `COMPOSE_PROJECT_NAME`, then `stack`), the media mirror settings (`MEDIA_*`), `LOCK_WAIT` (10m) and the MongoDB connection settings (`MONGO_*`, using the `backup` role over TLS).
- `log` prints a UTC-timestamped `[backup]` line to stdout, which ends up in the container log.
- `secret_from_file VAR PATH` reads a secret file into the global `SECRET_FROM_FILE`.
  - It drops exactly one trailing newline (`\n` or `\r\n`).
  - An empty file gives an empty result.
  - A missing or unreadable file returns 1.
- **Heartbeat token resolution:** `HEARTBEAT_TOKEN` is resolved at source time. `BACKUP_HEARTBEAT_TOKEN_FILE` overrides `BACKUP_HEARTBEAT_TOKEN` when the file is non-empty. An unreadable file makes the script exit.
- `restic_run` runs `restic --retry-lock "$LOCK_WAIT" ...`.
- `ensure_repository` runs `restic init` only when `restic cat config` exits 10 (repository missing). Any other failure is surfaced.
- `heartbeat ok|fail [reason]` POSTs to `BACKUP_HEARTBEAT_URL` with curl. It does nothing if the URL is empty. On `fail` it rewrites `success=true` to `success=false` and adds an `error` parameter. It sends a Bearer token if one is set. Delivery failure is only logged.
- `run_job NAME cmd...` runs the command as a background job and waits for it. It logs the duration, sends `heartbeat ok` or `heartbeat fail`, and returns the job's exit code.
- `s3_rclone ENDPOINT KEY_ID SECRET_FILE rclone-args...` runs rclone against an S3-compatible server using an on-the-fly `:s3:` remote configured through `RCLONE_S3_*` variables. These are set in a subshell, so the secret never lands in a config file or in `ps`.
- `write_mongo_config DIR` writes a `mongo.yaml` config file holding the password into the given directory, using umask 077, for mongodump/mongorestore `--config`.
- `count_lines` reads a mongodump/mongorestore log on stdin and prints sorted `namespace<TAB>documents` lines.

## Relationships
No graph neighbors. The header says the backup scripts source this file, but none are listed in the dependency graph. The heartbeat URL is described as having the same shape as `ALERT_HEARTBEAT_URL`.

## Notes
- An empty `BACKUP_REPOSITORY` means the feature is dormant. This file only exports the empty value, so the calling scripts must handle that.
- `run_job` runs the body in a background subshell. Bash disables `set -e` for functions called inside `if` or `||`, which would let a failed step slide into the next one. A background subshell keeps `set -e` on.
- `heartbeat` failures are deliberately non-fatal ("the silence IS the alarm"). Token-file errors are caught early, at source time, for that reason.
- The `s3_rclone` call to `secret_from_file` passes the file path as the "variable" name, so it appears in the error message.
- Repository credentials come from a secret file rather than environment variables, so `docker inspect` does not show them.
- The media mirror lives in its own volume folder (`/media-mirror`), not the cache volume, because restic never backs up its own cache directory.
