---
source: compose.backup-server.yaml
source_sha256: bf5d0d65875fcf3df5eb2c9a0402b9aef20000a71509b11a835b9ce9dc3b483c
context_sha256: 663459b9c337cdf4abbe826262c66e4c9a34f617bf210808e0618889311e8f4f
generated_at: 2026-12-29T05:48:54.561283+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.backup-server.yaml

## Purpose
Compose stack for the second machine that stores every client's restic backups. It splits the roles: an append-only REST server that accepts new backups but refuses deletes, and a maintenance job that prunes and checks the same disk. Even someone who has compromised a client's app server and holds its restic password can't erase the history. The stack is dormant until a client sets `BACKUP_REPOSITORY=rest:https://<host>:8000/<client>/`. Run it from this directory with its own `.env`: `docker compose -f compose.backup-server.yaml up -d`.

## Key elements
- **`init`**: One-shot root container. It creates `/data/repos` on the `backup-data` volume and chowns it to 1000:1000, using only the `CHOWN` capability. It uses a subfolder because an image's own `/data` can reset ownership of the volume root. Both other services wait for it with `service_completed_successfully`.
- **`rest`**: Runs the pinned `rclone/rclone` image (tag plus digest) as `rclone serve restic /data/repos`.
  - Flags: `--append-only`, `--private-repos` (each user reaches only the folder of the same name), `--htpasswd`, TLS cert and key, `--min-tls-version=tls1.2`.
  - It publishes one port: `${BACKUP_SERVER_BIND:-0.0.0.0}:${BACKUP_SERVER_PORT:-8000}:8000`.
  - `HOME=/tmp` on a tmpfs, because the root filesystem is read-only.
- **`maintenance`**: Runs the backup image (`BACKUP_IMAGE`, default `boilerplate-backup:latest`) with `BACKUP_SERVER_MODE=true`. It does weekly forget, prune and check; the default schedule is `0 4 * * 0`.
  - Retention and check settings: `BACKUP_KEEP_HOURLY/DAILY/WEEKLY/MONTHLY` (defaults 24, 7, 4, 6), `BACKUP_CHECK_SUBSET` (5%) and `BACKUP_STEP_TIMEOUT` (24h).
  - It mounts `./backup-server/clients` read-only at `/clients` for the clients' restic passwords, and `backup-cache` at `/cache`.
  - It has an optional heartbeat (`BACKUP_HEARTBEAT_URL`, empty = off) with a token read from a file.
  - It has a curl healthcheck against supercronic's `/health` on port 9746, declared in the compose file.
- **Anchors**: `x-logging` (json-file by default, via `CONTAINER_LOG_DRIVER`; 10m x 5 files) and `x-hardening` (read-only root, `cap_drop: ALL`, `no-new-privileges`, user 1000:1000).
- **Secrets** (all files under `./backup-server/`): `htpasswd`, `tls.crt`, `tls.key` and `heartbeat_token`.
- **Volumes**: `backup-data` holds every client's repository, so it is the volume to size and back up. `backup-cache` is the maintenance cache.

## Relationships
- **`compose.production.yaml`**: The client-side counterpart. This stack is separate and reachable only when a client points its `BACKUP_REPOSITORY` at it. No client service depends on it.
- **`INSTALL.md`**: Listed as a graph neighbor. This file itself points to `docs/operate/backup-server.md` for setup, adding a client and restoring.
- The `init` service builds from `docker/Dockerfile.backup` (context `.`), and `maintenance` reuses the same image.

## Notes
- The secrets, `htpasswd` bcrypt hashes with user equal to client name, and the TLS certificate and key, are bind-mounted from the gitignored `./backup-server/` and never baked into an image.
- An empty `heartbeat_token` file means no bearer header is sent.
- The image's own `HEALTHCHECK` is deliberately not relied on. Podman builds OCI images, which drop it, so the healthcheck is declared in the compose file.
- Provider-neutral: it runs on Docker or Podman, uses no Docker socket, and uses no host paths beyond those listed.
