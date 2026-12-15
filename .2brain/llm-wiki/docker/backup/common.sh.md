---
source: docker/backup/common.sh
source_sha256: fc26bc50ffd341e9bf81bdfff250f1dabd4c7bcbddaaa7019d84059cc3f415ad
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:35:36.697984+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/common.sh

## Purpose
Shared Bash library sourced (never run) by the backup scripts. It sets defaults for all `BACKUP_*` knobs, exports restic's environment, loads repository credentials from a secret file, and provides helpers for logging, heartbeats, job wrapping, S3 mirroring via rclone, and MongoDB dump/restore support. Its header points to `docs/operate/backups.md` for the design.

## Key elements
- **Environment setup**: exports `RESTIC_REPOSITORY` (from `BACKUP_REPOSITORY`), `RESTIC_PASSWORD_FILE` (default `/run/secrets/restic_password`), and `RESTIC_CACHE_DIR` (default `/cache`). If the repository env file (`BACKUP_REPOSITORY_ENV_FILE`, default `/run/secrets/restic_repository_env`) is non-empty, its `NAME=value` lines are sourced with `set -a`.
- **Config variables**: `BACKUP_HOST` (defaults to `COMPOSE_PROJECT_NAME`, then `stack`), `MEDIA_*` (endpoint, bucket, region, access key, secret key file, mirror dir `/media-mirror`), `LOCK_WAIT` (default `10m`), and `MONGO_*` (host, port, user `backup`, password file, CA file).
- `log` — prints a UTC-timestamped `[backup]` line to stdout (the container log).
- `secret_from_file VAR PATH` — reads a secret file into `$SECRET_FROM_FILE`. Drops exactly one trailing newline (`\n` or `\r\n`), returns an empty result for an empty file, and fails if the file is missing or unreadable.
- `HEARTBEAT_TOKEN` — resolved at source time from `BACKUP_HEARTBEAT_TOKEN`, overridden by `BACKUP_HEARTBEAT_TOKEN_FILE` if that file is non-empty. An unreadable file makes the script `exit 1`.
- `restic_run` — runs `restic --retry-lock "$LOCK_WAIT" ...`.
- `ensure_repository` — runs `restic cat config`. Only exit code 10 (repository missing) triggers `restic init`. Any other failure is logged and re-run to surface the error.
- `heartbeat ok|fail [reason]` — POSTs to `BACKUP_HEARTBEAT_URL` with curl (20s timeout, 3 retries, optional Bearer token). On `fail` it swaps `success=true` for `success=false` in the URL and adds an `error` parameter. Does nothing if the URL is empty. Delivery failure is only logged.
- `run_job NAME cmd...` — runs the command as a background job and waits for it. It logs start, duration and outcome, sends the heartbeat (green or red), and returns the job's exit code.
- `s3_rclone ENDPOINT KEY_ID SECRET_FILE rclone-args...` — runs rclone against an S3-compatible server with an on-the-fly `:s3:` remote configured through `RCLONE_S3_*` variables (provider `Other`) inside a subshell.
- `write_mongo_config DIR` — writes a `mongo.yaml` file (mode 0600) into the given directory, containing the Mongo password so it stays out of `ps` and `/proc/*/cmdline`.
- `count_lines` — filters a mongodump/mongorestore log from stdin into sorted `namespace<TAB>documents` lines.

## Relationships
No graph neighbors. The header says the backup scripts source it, but they are not named here.

## Notes
- `set -euo pipefail` is applied to every script that sources this file.
- Secrets are kept out of the environment, `docker inspect`, and process arguments by using secret files, with the exception of the exported `RCLONE_S3_*` variables inside the `s3_rclone` subshell.
- `run_job` runs the body in a background subshell on purpose: bash disables `set -e` inside functions called from `if` or `||`, which could let a failed step be skipped.
- Heartbeat failures are deliberately non-fatal, because a missing heartbeat is itself the alarm. The token file is resolved once at source time so a bad file stops the job early.
- `BACKUP_REPOSITORY` empty means the backup is dormant. The check itself is not in this file.
- `write_mongo_config` writes the password inside double quotes without escaping, so a password containing `"` or `\` would break the YAML. It also strips newlines from the password.
- The media mirror folder lives on its own volume rather than the cache volume, because restic never backs up its own cache directory.
- The `secret_from_file` rule is described in the source as the same as `secret-files.ts`.
