---
source: docker/backup/entrypoint.sh
source_sha256: 7ad3e0ae3d531fea228a3d9ebee2008e64e138abdf16988a048620a7ee4ba3aa
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:36:06.820995+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/entrypoint.sh

## Purpose
Start script for the `backup` service container. It turns environment variables into a crontab file, validates it, then replaces itself with `supercronic` to run the scheduled jobs. It exists so the container's behavior (active, dormant, or backup-server maintenance) is controlled entirely by configuration.

## Key elements
- **`CRONTAB`**: output path, from `BACKUP_CRONTAB`, default `/tmp/crontab`.
- **Server mode** (`BACKUP_SERVER_MODE=true`): writes one entry, `backup-server-maintenance`, on `BACKUP_SERVER_SCHEDULE` (default `0 4 * * 0`). This is for the second machine's kit: prune and check only.
- **Dormant mode** (`BACKUP_REPOSITORY` empty or unset): writes only a comment line, so the crontab has no jobs. The container idles, stays healthy, and prints no boot warning.
- **Normal mode**: writes two entries:
  - `backup-job` on `BACKUP_SCHEDULE` (default `0 * * * *`, hourly).
  - `backup-maintenance` on `BACKUP_CHECK_SCHEDULE` (default `30 3 * * 0`).
- **`supercronic -test`**: parses the crontab and exits on error.
- **`exec supercronic`**: runs with `-passthrough-logs` and `-prometheus-listen-address 127.0.0.1:9746`.

## Relationships
No graph neighbors. The job commands it schedules (`backup-job`, `backup-maintenance`, `backup-server-maintenance`) are referenced by name only and are not defined in this file.

## Notes
- Mode precedence: `BACKUP_SERVER_MODE` is checked first, so it wins over an empty `BACKUP_REPOSITORY`.
- `set -euo pipefail` is on, and `supercronic -test` fails the container at startup on a bad cron expression. Otherwise the job would silently never run.
- `exec` makes supercronic the container's main process (it receives signals directly).
- The Prometheus listener is bound to loopback only. Its `/health` endpoint is used as the container's healthcheck.
- Job output goes straight to the container log.
