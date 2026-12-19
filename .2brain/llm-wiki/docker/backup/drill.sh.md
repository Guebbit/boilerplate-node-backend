---
source: docker/backup/drill.sh
source_sha256: c85d531cdd668596491bb90144defb7afb465a02a1de28e0b4daade7265a1305
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T05:56:22.516828+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/drill.sh

## Purpose
An end-to-end proof that the backup system works, using plain `docker run` (no compose, no host ports). It starts a real replica-set Mongo and a real Garage media bucket, backs them up with the backup image into a local restic repository, and checks deduplication. It then runs the restore drill into throwaway instances and checks that a damaged repository and the second-machine kit (an rclone append-only server) behave as intended. Run it with `npm run backup:drill`, or in CI as the `backup-drill` job. It cleans up after itself.

## Key elements
- **Setup variables**: `ID` is `boilerplate-bdrill<pid>`. It names the containers and the private `--internal` network, and labels everything. `IMAGE` comes from `BACKUP_DRILL_IMAGE` and defaults to `boilerplate-backup:drill`. The Mongo, Garage and rclone images are read with `sed` from `compose.yaml` and `compose.backup-server.yaml` so they match the pinned versions. The Gatus image comes from `BACKUP_DRILL_GATUS_IMAGE`.
- **`step` / `die`**: print a step heading, and fail the drill with a message.
- **`cleanup`** (EXIT trap): removes labelled containers, volumes, the network, the built image and the temp dir. It prints `BACKUP DRILL PASSED` only if the exit code is 0 and `PASS=1`. Setting `BACKUP_DRILL_KEEP` skips the removal.
- **`run` / `volume`**: `docker run` and `docker volume create` with the drill label (`$ID`) and `crew=boilerplate`.
- **`backup_image <script> [args]`**: runs one script from the backup image once, as the `backup` service would. It runs as user 1000:1000, read-only, with all capabilities dropped and a tmpfs `/tmp`. It mounts the secrets, the CA, and the cache, repo and media-mirror volumes. It passes the media endpoint, host, repository and heartbeat URL as env vars. `EXTRA` holds additional `docker run` flags.
- **`raw_size` / `data_blobs`**: use restic inside the image to report the repository's stored bytes (`stats --mode raw-data`) and its count of data blobs (`list blobs`).
- **`mongosh_root`**: runs a root-credentialed `mongosh` over TLS inside the database container.
- **`wait_for_garage`**: polls `/garage status` for up to 60 seconds.
- **`throwaway`**: starts a fresh no-auth Mongo (`restore-drill-db`) and a fresh Garage (`restore-drill-media`) to restore into. Its definition is cut off in the visible source.
- **Steps visible**:
  - Build the backup image from `docker/Dockerfile.backup`.
  - Generate random secrets and create the network and volumes.
  - Start Mongo with a keyFile, TLS and `--replSet rs0`, using `docker/mongo-entrypoint.sh` and `docker/mongo-init.js`. `docker/mongo-rs-init.sh` initialises the replica set.
  - Start Garage with `docker/garage.toml`.
  - Seed three collections of 4000 docs each, and upload a 2 MB random `images/photo.jpg` over S3 with rclone.
  - Run `backup-job` three times: first, after a small change, and with nothing changed.
  - Fail unless the unchanged run adds at most 2 data blobs.

## Relationships
This file has no dependency-graph neighbors and is a standalone entry point.

## Notes
- The script `cd`s to the repo root, so it can be launched from anywhere.
- It uses `set -euo pipefail`, and the drill's own bucket, key and secrets are random or fixed throwaways. Live ones are never read.
- Deduplication is checked by counting blobs, not bytes. A byte threshold near restic's chunk size (up to 8 MiB) would flap with the dump's size.
- The secret files are `chmod 0644` and the temp dirs `0755` so the container's uid 1000 can read them.
- Leftover containers are traceable by the `boilerplate-bdrill<pid>-*` names and the labels.
