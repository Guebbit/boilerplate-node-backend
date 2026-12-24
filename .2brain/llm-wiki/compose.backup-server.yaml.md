---
source: compose.backup-server.yaml
source_sha256: a8821713050e250eb2eb1befae112284f857cd589ba8f7ba0916b14be2ef5463
context_sha256: 70ac1bf409d9d13395e0c82c2ac395f1621544d0a572543f0607843132866d5c
generated_at: 2026-12-24T23:11:55.579720+00:00
model: claude-code:claude-sonnet-5-5
---

# compose.backup-server.yaml

## Purpose
Compose stack for the second machine where every client's restic backups land. It serves an append-only restic endpoint, so a compromised client can't delete its history. It also runs the scheduled prune and check jobs, which are the only place deletes happen. It is dormant until someone starts it with `docker compose -f compose.backup-server.yaml up -d`. A client only uses it after setting `BACKUP_REPOSITORY=rest:https://<host>:8000/<client>/`.

## Key elements
- **`init`**: one-shot root container (only `CHOWN` capability). It creates `/data/repos` on the `backup-data` volume and chowns it to 1000:1000. It uses a subfolder because an image with its own `/data` (rclone's) resets ownership of an empty volume's root on first mount.
- **`rest`**: pinned `rclone/rclone` image (tag plus digest), running `rclone serve restic /data/repos`.
  - Flags: `--append-only`, `--private-repos`, `--htpasswd`, TLS cert and key, and `--min-tls-version=tls1.2`.
  - `--private-repos` ties each user to the folder of the same name.
  - Publishes `${BACKUP_SERVER_BIND:-0.0.0.0}:${BACKUP_SERVER_PORT:-8000}:8000`.
  - Uses `HOME=/tmp` on a tmpfs.
- **`maintenance`**: runs `${BACKUP_IMAGE:-boilerplate-backup:latest}` with `BACKUP_SERVER_MODE=true`. Per the header, it runs weekly `restic forget --prune` and `restic check`.
  - Schedule: `BACKUP_SERVER_SCHEDULE`, default `0 4 * * 0`.
  - Retention: `BACKUP_KEEP_HOURLY`, `BACKUP_KEEP_DAILY`, `BACKUP_KEEP_WEEKLY` and `BACKUP_KEEP_MONTHLY` (defaults 24, 7, 4 and 6).
  - Check: `BACKUP_CHECK_SUBSET`, default `5%`.
  - Optional heartbeat to a Gatus endpoint through `BACKUP_HEARTBEAT_URL` and a token file.
  - Healthcheck: curls supercronic's `/health` on port 9746. It is declared in the compose file because Podman's OCI images drop the image's own `HEALTHCHECK`.
- **Secrets**, read from `./backup-server/`:
  - `htpasswd`: one bcrypt line per client.
  - `tls.crt` and `tls.key`: the certificate the clients verify.
  - `heartbeat_token`: an empty file means no bearer header.
  - Per-client restic passwords are mounted read-only from `./backup-server/clients` at `/clients`.
- **Volumes**: `backup-data` holds all repositories and is the thing to back up and size. `backup-cache` is mounted at `/cache`.
- **YAML anchors**: `&logging` (the `CONTAINER_LOG_DRIVER` driver, with 10m x 5 file rotation) and `&hardening` (read-only root, `cap_drop: ALL`, `no-new-privileges`, user 1000:1000).

## Relationships
- `compose.production.yaml`: the client-side stack. Nothing there points at this file until a client sets `BACKUP_REPOSITORY` to this server's `rest:` URL.
- `docs/operate/backups-restore-drill.md`: the restore drill, which exercises the backups this server holds.
- `github/workflows/image-scan.yml`: its link to this file isn't visible here. The scan plausibly covers the images this file uses, but that isn't shown.

## Notes
- Run it from its own directory with its own `.env`. `.env-example` has the `BACKUP_SERVER_*` and `BACKUP_KEEP_*` block.
- `./backup-server/` is gitignored and never baked into an image.
- Append-only is enforced by the server, not by the client. A client that holds its restic password still can't erase history.
- `maintenance` can delete because it works on the disk directly rather than through `rest`.
- The stack mounts no Docker socket and no host paths beyond `./backup-server/`.
- Both long-running services are hardened (read-only root, tmpfs `/tmp` with `noexec,nosuid`).
