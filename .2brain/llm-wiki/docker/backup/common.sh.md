---
source: docker/backup/common.sh
generated_at: 2026-12-14T06:48:24.218868+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/common.sh

## Purpose
Shared library for the backup scripts. It is sourced, never run. It sets `set -euo pipefail`, defines the configuration knobs and their defaults, exports restic's environment, and provides helpers for logging, secret reading, heartbeats, job wrapping, S3 mirroring via rclone, and MongoDB dump config and log parsing. The design is documented in `docs/operate/backups.md`.

## Key elements
- **Environment setup**
  - Exports `RESTIC_REPOSITORY` (from `BACKUP_REPOSITORY`, empty means dormant), `RESTIC_PASSWORD_FILE` (default `/run/secrets/restic_password`) and `RESTIC_CACHE_DIR` (default `/cache`).
  - If the secret file `BACKUP_REPOSITORY_ENV_FILE` (default `/run/secrets/restic_repository_env`) is non-empty, it is sourced with `set -a`. It holds `NAME=value` lines such as REST credentials or AWS keys, which keeps them out of `docker inspect`.
  - `BACKUP_HOST` defaults to `COMPOSE_PROJECT_NAME`, then `stack`. It is the snapshot label that `restic forget` groups by.
- **Media mirror settings:** `MEDIA_ENDPOINT`, `MEDIA_BUCKET`, `MEDIA_REGION`, `MEDIA_ACCESS_KEY_ID`, `MEDIA_SECRET_KEY_FILE` and `MEDIA_MIRROR_DIR`. An empty endpoint means no media bucket is mirrored.
- **Other settings:** `LOCK_WAIT` (default `10m`) and the Mongo settings `MONGO_HOST`, `MONGO_PORT`, `MONGO_USER` (default `backup`), `MONGO_PASSWORD_FILE` and `MONGO_CA_FILE`.
- `log` prints a UTC-timestamped `[backup]` line.
- `secret_from_file VAR PATH` puts the file's contents in `$SECRET_FROM_FILE`.
  - It drops exactly one trailing newline (`\n` or `\r\n`).
  - An empty file gives an empty result.
  - A missing or unreadable file returns 1.
- `HEARTBEAT_TOKEN` is resolved at source time. `BACKUP_HEARTBEAT_TOKEN_FILE` wins over `BACKUP_HEARTBEAT_TOKEN` when the file is non-empty. An unreadable file makes the script `exit 1`.
- `restic_run` runs restic with `--retry-lock "$LOCK_WAIT"`.
- `ensure_repository` runs `restic init` only when `restic cat config` exits 10 (repository missing). Any other failure is re-run so it surfaces as an error.
- `heartbeat ok|fail [reason]` POSTs to `BACKUP_HEARTBEAT_URL` with curl, using a bearer token if one is set.
  - An empty URL turns it off.
  - On failure it swaps `success=true` for `success=false` and adds an `error` parameter.
  - Delivery failures are only logged.
- `run_job NAME cmd...` runs the command as a background job and waits for it. It logs the duration, sends `heartbeat ok` or `heartbeat fail`, and returns the job's exit code.
- `s3_rclone ENDPOINT KEY_ID SECRET_FILE rclone-args...` runs rclone against an S3-compatible server using `RCLONE_S3_*` variables, exported inside a subshell. No config file is written, and the secret stays out of `ps`.
- `write_mongo_config DIR` writes a mongodump/mongorestore config file holding the password into the directory `DIR` (a private temp dir passed by the caller), mode 0600 (umask 077), for the tools' `--config` option.
- `count_lines` reads a mongodump/mongorestore log on stdin and prints sorted `namespace<TAB>documents` lines.

## Relationships
No graph neighbors. The header says the backup scripts source this file, but they are not identified here.

## Notes
- `run_job` backgrounds the body and uses `wait` because bash disables `set -e` inside functions called from `if` or `||`. A background subshell keeps `set -e` on, so a failed step cannot slide into the next one.
- Heartbeat failures are never fatal. The code comment says the missing ping is itself the alarm.
- `ensure_repository` deliberately distinguishes exit code 10 from other errors, so a bad password or unreachable server is never treated as "no repository".
- `secret_from_file` follows the same rule as `secret-files.ts` and falls back silently only for empty files, never for missing ones.
- `s3_rclone` passes `$secret_file` as both arguments to `secret_from_file`, so error messages name the path rather than a variable.
- Sourcing the file has side effects: it can `exit 1` on an unreadable heartbeat token file and can export credentials from the repository env file.
