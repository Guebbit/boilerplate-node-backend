---
source: compose.backup-server.yaml
source_sha256: a8821713050e250eb2eb1befae112284f857cd589ba8f7ba0916b14be2ef5463
context_sha256: 2cb20478e798b48d8f8888312637fd0b384a4ac0ac6bc26526e97121f6f09bd1
generated_at: 2026-12-24T23:22:09.278795+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.backup-server.yaml

## Purpose
Compose stack for the "second machine" that stores every client's backups. It runs an append-only restic REST endpoint (so a compromised client cannot erase history) and a weekly maintenance job that is the only place deletions happen. It is dormant until someone starts it on a separate host and a client sets `BACKUP_REPOSITORY=rest:https://<host>:8000/<client>/`.

Run from this directory with its own `.env`:
`docker compose -f compose.backup-server.yaml up -d`

## Key elements
- **`init`**: one-shot root container (`cap_add: CHOWN` only). It creates `/data/repos` and chowns it to uid 1000, then exits. Both other services wait for it via `service_completed_successfully`.
- **`rest`**: `rclone serve restic /data/repos` from the pinned `docker.io/rclone/rclone:1.76.0@sha256:…` image.
  - Flags: `--append-only`, `--private-repos` (each user reaches only the folder with its own name), htpasswd auth, TLS cert and key, and `--min-tls-version=tls1.2`.
  - Publishes one port: `${BACKUP_SERVER_BIND:-0.0.0.0}:${BACKUP_SERVER_PORT:-8000}:8000`.
- **`maintenance`**: runs `${BACKUP_IMAGE:-boilerplate-backup:latest}` with `BACKUP_SERVER_MODE=true`.
  - It runs forget, prune and check on a schedule (`BACKUP_SERVER_SCHEDULE`, default `0 4 * * 0`).
  - Retention comes from the `BACKUP_KEEP_HOURLY/DAILY/WEEKLY/MONTHLY` variables (defaults 24/7/4/6). `BACKUP_CHECK_SUBSET` defaults to `5%`.
  - It can ping its own Gatus endpoint through `BACKUP_HEARTBEAT_URL` (empty means off) and `BACKUP_HEARTBEAT_TOKEN_FILE`.
  - It has its own healthcheck, a `curl` to `http://127.0.0.1:9746/health` (Supercronic).
- **`x-logging` / `x-hardening` anchors**: shared log rotation (10m × 5, driver from `CONTAINER_LOG_DRIVER`) and a hardening profile (read-only root, drop all caps, `no-new-privileges`, user `1000:1000`).
- **Secrets**, all files under `./backup-server/`: `htpasswd`, `tls.crt`, `tls.key`, `heartbeat_token`.
- **Volumes**: `backup-data` (all client repositories, the thing to size and back up) and `backup-cache`.

## Relationships
- `github/workflows/image-scan.yml` is the related neighbor. The file itself does not reference it. The `rest` image is pinned by digest, which suits an image-scanning workflow.
- Client stacks are linked only through their `BACKUP_REPOSITORY` setting.

## Notes
- `init` declares the build (`docker/Dockerfile.backup`) for the backup image, and `maintenance` reuses the same image tag.
- `maintenance` mounts `./backup-server/clients` read-only at `/clients`. It holds each client's restic password (`clients/<name>/password`), which the prune job needs. Apart from TLS, this is the only secret the machine holds.
- The `./backup-server/` files are gitignored and never baked into an image.
- The `maintenance` healthcheck is declared in Compose because Podman builds OCI images by default, and OCI drops the image's `HEALTHCHECK`.
- `init` creates a subfolder (`/data/repos`) instead of using the volume root. This is because an image with its own `/data` (rclone's) resets the ownership of an empty volume's root on first mount.
- An empty `heartbeat_token` file means no bearer header is sent.
- `rest` and `maintenance` use `tmpfs` for `/tmp`. `rest` sets `HOME=/tmp` so rclone can write its config on the read-only root.
- Setup, adding a client and restore steps are in `docs/operate/backup-server.md`.
