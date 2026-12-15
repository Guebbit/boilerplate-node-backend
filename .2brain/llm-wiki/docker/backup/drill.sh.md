---
source: docker/backup/drill.sh
generated_at: 2026-12-14T09:35:56.402339+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/drill.sh

## Purpose
An end-to-end proof that the backup system works, using plain `docker run` (no compose, no host ports). It starts a real replica-set Mongo and a real Garage bucket, backs them up with the backup image into a local-disk restic repository, checks deduplication, restores into throwaway instances and compares counts, and checks that a damaged repository fails the drill. It also exercises the second-machine kit (rclone append-only server). It leaves nothing behind. Run it with `npm run backup:drill` (CI job `backup-drill`); docs are in `docs/operate/backups.md#the-restore-drill`.

## Key elements
- **Config block**: resolves `MONGO_IMAGE`, `MEDIA_IMAGE` (Garage) and `RCLONE_IMAGE` by `sed`-extracting the pinned image refs from the repo's compose files. `IMAGE` defaults to `boilerplate-backup:drill` (override with `BACKUP_DRILL_IMAGE`). `GATUS_IMAGE` is overridable with `BACKUP_DRILL_GATUS_IMAGE`.
- **`step` / `die`**: print a heading; fail with `BACKUP DRILL FAILED: …` and exit 1.
- **`cleanup`** (EXIT trap): removes containers and volumes labelled with `$ID`, the network, the built image (only if this run built it) and the tmp dir. Prints `BACKUP DRILL PASSED` only if the exit code is 0 and `PASS=1`. `BACKUP_DRILL_KEEP` skips the teardown.
- **`run` / `volume`**: `docker run` and `docker volume create` with the `$ID` label and `crew=boilerplate`.
- **`backup_image <script> [args]`**: runs one script from the backup image once, the way the `backup` service does. It runs as user 1000:1000, read-only, with all caps dropped, secrets mounted, and the repo, cache, CA and media-mirror volumes. `BACKUP_REPOSITORY` (default `/repo`) and `BACKUP_HEARTBEAT_URL` are passed through, and the `EXTRA` array adds flags.
- **`raw_size` / `data_blobs`**: read restic's stored raw-data size and data-blob count, by sourcing the backup image's `common.sh` (installed at `/usr/local/lib/backup/common.sh` inside the image).
- **`mongosh_root`**: runs a root-credentialed mongosh over TLS in the database container.
- **`wait_for_garage`**: polls `/garage status` for up to 60 seconds.
- **`throwaway`**: recreates a fresh no-auth Mongo (`restore-drill-db`) and a fresh Garage (`restore-drill-media`) for restore targets.

## Flow (as visible)
1. Build the backup image from `docker/Dockerfile.backup`.
2. Generate random secrets and a heartbeat token (`drill-token`), then create an `--internal` network and volumes.
3. Start Mongo as the production compose file does (replSet `rs0`, keyFile, TLS, an entrypoint script, an init script), then run a replica-set init script.
4. Start Garage with a mounted `garage.toml` and upload a 2 MB random `images/photo.jpg` via rclone over S3.
5. Seed three collections (`users`, `sessions`, `notes`) with 4000 docs each.
6. Run `backup-job` three times (initial, after inserting 100 users, then unchanged).
7. Assert that the unchanged third run adds at most 2 data blobs.

The remaining steps (restore, damaged repository, second-machine kit) are outside the visible part of the file.

## Relationships
No graph neighbors; the drill is a standalone entry point with no dependency-graph links to other files.

## Notes
- Containers and volumes are named `boilerplate-bdrill<pid>-*`, so a leftover can be traced to its owner by name and label.
- Deduplication is checked by counting data blobs, not bytes. A byte threshold near one chunk's size (up to 8 MiB) would flap with the dump's size. The uncompressed archive is what lets restic deduplicate.
- Secret files are `chmod 0644` so the non-root (1000:1000) containers can read them.
- Image refs are scraped from the compose files with `sed`, so a change in the formatting of the `image:` lines there will break resolution.
- The drill uses its own Garage key (`MEDIA_KEY_ID`) and bucket on its private network. It never reads the live ones.
