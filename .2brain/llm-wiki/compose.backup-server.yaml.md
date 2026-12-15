---
source: compose.backup-server.yaml
source_sha256: a8821713050e250eb2eb1befae112284f857cd589ba8f7ba0916b14be2ef5463
context_sha256: 30a560304776f015ca484ffa9e186a9ef3bf9a5e84f8b335a5029d7610987b92
generated_at: 2026-12-14T09:34:15.913318+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.backup-server.yaml

## Purpose
Compose stack for a second machine that receives every client's restic backups and is the only place they are deleted. An append-only rclone REST server accepts new backups but refuses deletes, so a compromised client cannot erase history. A maintenance service prunes and checks the same disk. The stack is dormant until started with `docker compose -f compose.backup-server.yaml up -d` from this directory, using its own `.env`. Clients only use it once they set `BACKUP_REPOSITORY=rest:https://<host>:8000/<client>/`.

## Key elements
- **`init`**: one-shot root container with only the `CHOWN` capability added. It creates `/data/repos` on the `backup-data` volume and chowns it to 1000:1000. It uses a subfolder because rclone's image resets the ownership of an empty volume root.
- **`rest`**: `docker.io/rclone/rclone:1.76.0` pinned by digest, running `serve restic /data/repos` with `--append-only`, `--private-repos`, `--htpasswd`, TLS cert and key, and `--min-tls-version=tls1.2`. It publishes `${BACKUP_SERVER_BIND:-0.0.0.0}:${BACKUP_SERVER_PORT:-8000}:8000`. `--private-repos` limits each user to the folder named like it.
- **`maintenance`**: runs `${BACKUP_IMAGE:-boilerplate-backup:latest}` with `BACKUP_SERVER_MODE=true`. It does a scheduled `forget --prune` and `check` (default `0 4 * * 0`, weekly). Retention comes from `BACKUP_KEEP_HOURLY/DAILY/WEEKLY/MONTHLY` and `BACKUP_CHECK_SUBSET`. It mounts `./backup-server/clients` read-only for the client restic passwords. It has a curl healthcheck on `127.0.0.1:9746/health`, which is Supercronic's endpoint.
- **Optional heartbeat**: `BACKUP_HEARTBEAT_URL` (empty means off) and `BACKUP_HEARTBEAT_TOKEN_FILE` feed this machine's own Gatus endpoint.
- **`x-logging` / `x-hardening` anchors**: shared logging config (`CONTAINER_LOG_DRIVER`, 10m x 5 files) and hardening (read-only root, `cap_drop: ALL`, no-new-privileges, user 1000:1000). Both `rest` and `maintenance` use them.
- **Secrets**: `htpasswd`, `tls_cert`, `tls_key` and `backup_heartbeat_token`, all files under `./backup-server/`.
- **Volumes**: `backup-data` holds all client repositories. `backup-cache` is the maintenance cache.

## Relationships
- **`compose.production.yaml`**: the client-side stack. Nothing there points at this file until a client sets `BACKUP_REPOSITORY` to this server's `rest:` URL.
- **`github/workflows/image-scan.yml`**: no interaction is visible in this file. Both this file and the scan workflow concern container images, since `rest` is digest-pinned and `init` and `maintenance` use `BACKUP_IMAGE`.

## Notes
- `./backup-server/` is gitignored and never baked into an image. It must contain `htpasswd` (bcrypt, one line per client), `tls.crt`, `tls.key`, `clients/<name>/password` and `heartbeat_token`. An empty `heartbeat_token` file means no bearer header.
- `init` builds from `docker/Dockerfile.backup`, and `maintenance` reuses the same image. Setup, adding a client and restoring are documented in `docs/operate/backup-server.md`.
- The `maintenance` healthcheck is declared in compose because Podman's OCI image format drops the image's own `HEALTHCHECK`.
- `rest` and `maintenance` both wait for `init` to complete successfully.
- `rest` and `maintenance` use a `noexec` tmpfs at `/tmp` (rclone's `HOME` is `/tmp`). No Docker socket or other host paths are mounted.
- The `rest` image is pinned by digest, so upgrades need a manual bump of both the tag and the digest.
