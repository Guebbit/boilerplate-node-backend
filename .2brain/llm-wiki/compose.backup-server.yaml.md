---
source: compose.backup-server.yaml
source_sha256: bf5d0d65875fcf3df5eb2c9a0402b9aef20000a71509b11a835b9ce9dc3b483c
context_sha256: 663459b9c337cdf4abbe826262c66e4c9a34f617bf210808e0618889311e8f4f
generated_at: 2026-12-29T05:02:03.301081+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.backup-server.yaml

## Purpose
Compose stack for the second machine that stores every client's restic backups. It is the only place where backups are deleted. It is dormant until someone starts it (`docker compose -f compose.backup-server.yaml up -d`, from this directory, with its own `.env`). A client uses it only after setting `BACKUP_REPOSITORY=rest:https://<host>:8000/<client>/`.

## Key elements
- **`init`**: one-shot service that runs as root with only `CHOWN`. It creates `/data/repos` on the `backup-data` volume and chowns it to 1000:1000, then exits. It uses a subfolder because an image with its own `/data` (rclone's) resets ownership of an empty volume root.
- **`rest`**: runs `rclone serve restic /data/repos` with `--append-only`, `--private-repos` and `--min-tls-version=tls1.2`. It uses htpasswd auth and TLS from secrets. A compromised client can add backups but cannot delete history. `--private-repos` limits each user to the folder with their name.
  - It publishes `${BACKUP_SERVER_BIND:-0.0.0.0}:${BACKUP_SERVER_PORT:-8000}:8000`.
  - The rclone image is pinned by tag and digest.
- **`maintenance`**: runs `${BACKUP_IMAGE:-boilerplate-backup:latest}` with `BACKUP_SERVER_MODE=true`. On a cron schedule (default `0 4 * * 0`, weekly) it runs `restic forget --prune` and `restic check` on every client repo.
  - Retention comes from `BACKUP_KEEP_HOURLY/DAILY/WEEKLY/MONTHLY` (defaults 24/7/4/6).
  - Other knobs are `BACKUP_CHECK_SUBSET` (default `5%`) and `BACKUP_STEP_TIMEOUT` (default `24h`).
  - It optionally sends a heartbeat to this machine's own Gatus endpoint via `BACKUP_HEARTBEAT_URL`. An empty URL turns it off.
  - It has a healthcheck against `http://127.0.0.1:9746/health` (Supercronic).
- **`x-logging` / `x-hardening`** anchors: shared log rotation (10m × 5 files) and hardening (read-only root, `cap_drop: ALL`, `no-new-privileges`, user 1000:1000). `init` sets its own security options.
- **Secrets** (files under `./backup-server/`): `htpasswd`, `tls.crt`, `tls.key`, `heartbeat_token`.
- **Volumes**: `backup-data` (all repositories, the thing to back up and size) and `backup-cache`.

## Relationships
- **`compose.production.yaml`**: the client-side stack. Nothing there points at this file until a client sets `BACKUP_REPOSITORY` to this server's `rest:` URL.
- **`INSTALL.md`**: neighbor in the graph. The file itself points to `docs/operate/backup-server.md` for setup, adding a client and restoring.
- `init` builds the backup image from `docker/Dockerfile.backup`. `rest` and `maintenance` both wait for `init` to complete successfully.

## Notes
- `./backup-server/` is gitignored and never baked into an image. `clients/<name>/password` holds each client's restic password. The `maintenance` service reads it through a read-only mount (`./backup-server/clients:/clients:ro`) for pruning.
- An empty `heartbeat_token` file means no bearer header is sent.
- The healthcheck is declared in the compose file because Podman builds OCI images by default, and OCI drops the image's own `HEALTHCHECK`.
- `rest` and `maintenance` get a 64 MB `noexec` tmpfs at `/tmp`. `rest` sets `HOME=/tmp` for rclone's config.
- It does not use the Docker socket and uses no host path except those under `./backup-server/`.
