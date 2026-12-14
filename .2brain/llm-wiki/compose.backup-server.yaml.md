---
source: compose.backup-server.yaml
source_sha256: a8821713050e250eb2eb1befae112284f857cd589ba8f7ba0916b14be2ef5463
context_sha256: 30a560304776f015ca484ffa9e186a9ef3bf9a5e84f8b335a5029d7610987b92
generated_at: 2026-12-14T06:46:55.621126+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.backup-server.yaml

## Purpose
Compose stack for a second, separate machine that receives every client's restic backups and is the only place they are deleted. It splits the work in two. An append-only REST server accepts new backups but refuses deletes, so a compromised client can't erase its own history. A maintenance job does the retention pruning and integrity checks on the same disk. The stack is dormant until someone starts it on a second machine and a client sets `BACKUP_REPOSITORY=rest:https://<host>:8000/<client>/`.

## Key elements
- **`init`**: one-shot root container (`cap_add: [CHOWN]` only). It creates `/data/repos` on the `backup-data` volume and chowns it to `1000:1000`. It uses a subfolder because an image with its own `/data` (rclone's) resets ownership of an empty volume root on first mount.
- **`rest`**: pinned `rclone/rclone` image (tag plus digest) running `rclone serve restic /data/repos`.
  - Flags: `--append-only`, `--private-repos`, `--htpasswd`, TLS cert and key, and `--min-tls-version=tls1.2`.
  - `--private-repos` ties each user to the folder of the same name.
  - Publishes `${BACKUP_SERVER_BIND:-0.0.0.0}:${BACKUP_SERVER_PORT:-8000}`.
  - `HOME=/tmp` on a `noexec` tmpfs.
- **`maintenance`**: runs `${BACKUP_IMAGE:-boilerplate-backup:latest}` with `BACKUP_SERVER_MODE=true`.
  - It runs forget, prune and check on a schedule (`BACKUP_SERVER_SCHEDULE`, default `0 4 * * 0`).
  - Retention comes from `BACKUP_KEEP_HOURLY/DAILY/WEEKLY/MONTHLY` (defaults 24/7/4/6).
  - `BACKUP_CHECK_SUBSET` defaults to `5%`.
  - It mounts `./backup-server/clients` read-only for the per-client restic passwords, and `backup-cache` at `/cache`.
  - It has an optional heartbeat (`BACKUP_HEARTBEAT_URL`, empty means off) and a curl healthcheck against `127.0.0.1:9746/health`.
- **`x-logging` / `x-hardening`** anchors: log rotation (10m x 5, driver from `CONTAINER_LOG_DRIVER`) and a hardened profile (`read_only`, `cap_drop: ALL`, `no-new-privileges`, user `1000:1000`).
- **Secrets**, from files under `./backup-server/`: `htpasswd`, `tls_cert` (`tls.crt`), `tls_key` (`tls.key`) and `backup_heartbeat_token` (`heartbeat_token`).
- **Volumes**: `backup-data` (all client repositories, the thing to size and back up) and `backup-cache`.

## Relationships
- `compose.production.yaml`: the client-side stack. Nothing there points at this file until a client sets `BACKUP_REPOSITORY` to this server's `rest:` URL. This file is meant to be run separately, on another machine, with its own `.env`.
- `github/workflows/image-scan.yml`: no interaction is visible in this file.

## Notes
- Run it from this directory: `docker compose -f compose.backup-server.yaml up -d`.
- `./backup-server/` is gitignored and never baked into an image. `clients/<name>/password` holds each client's restic password for the prune job.
- An empty `heartbeat_token` file means no bearer header is sent.
- The healthcheck is declared in the compose file because Podman builds OCI images by default, and OCI drops the image's own `HEALTHCHECK`.
- It needs no Docker socket and no host paths beyond `./backup-server/`.
- The `rest` image is pinned by digest, so it must be updated deliberately.
- Setup, adding a client and restore steps are in `docs/operate/backup-server.md`.
