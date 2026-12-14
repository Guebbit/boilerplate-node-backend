---
source: docker/backup/entrypoint.sh
source_sha256: 7ad3e0ae3d531fea228a3d9ebee2008e64e138abdf16988a048620a7ee4ba3aa
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T06:48:57.522111+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/entrypoint.sh

## Purpose
Start script for the `backup` container service. It generates a crontab from environment variables, validates it, and then replaces itself with `supercronic` to run the scheduled jobs. The script's header comment points to `docs/operate/backups.md#the-knobs` for the design.

## Key elements
- **`CRONTAB`**: the output path, set by `BACKUP_CRONTAB` and defaulting to `/tmp/crontab`.
- **Server mode** (`BACKUP_SERVER_MODE=true`): writes one entry that runs `backup-server-maintenance` on `BACKUP_SERVER_SCHEDULE` (default `0 4 * * 0`). A comment describes this as the second machine's kit, which only prunes and checks.
- **Dormant mode** (`BACKUP_REPOSITORY` empty): writes only a comment. The container idles and stays healthy, and it prints no boot warning.
- **Normal mode**: writes two entries.
  - `backup-job` runs on `BACKUP_SCHEDULE` (default `0 * * * *`, hourly).
  - `backup-maintenance` runs on `BACKUP_CHECK_SCHEDULE` (default `30 3 * * 0`).
- **`supercronic -test`**: parses the crontab and exits, so an invalid cron expression stops the container at startup.
- **`exec supercronic`**: runs with `-passthrough-logs` and `-prometheus-listen-address 127.0.0.1:9746`.

## Relationships
No neighbors in the dependency graph. The script refers to the commands `backup-job`, `backup-maintenance` and `backup-server-maintenance` by name through the crontab. They are not defined in this file.

## Notes
- Server mode is checked first, so it takes precedence over an empty `BACKUP_REPOSITORY`.
- The crontab is overwritten on every start.
- Supercronic's `/health` endpoint is bound to loopback only (127.0.0.1:9746). The container's healthcheck uses it.
- Job output goes straight to the container log.
- `set -euo pipefail` is on, so a failed `-test` aborts before `exec`.
