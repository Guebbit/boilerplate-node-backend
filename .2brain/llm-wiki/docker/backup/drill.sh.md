---
source: docker/backup/drill.sh
source_sha256: c85d531cdd668596491bb90144defb7afb465a02a1de28e0b4daade7265a1305
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T06:48:44.681989+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/backup/drill.sh

## Purpose
An end-to-end proof of the backup system, run with plain `docker run` (no compose, no published host ports). It starts a real replica-set Mongo and a real Garage media bucket, backs them up with the backup image into a local restic repository, and checks deduplication and the restore path. It also checks that a damaged repository fails the drill, and exercises the second-machine "append-only" rclone server kit. It leaves nothing behind. Run it with `npm run backup:drill`, or in CI as the `backup-drill` job. Docs: `docs/operate/backups.md#the-restore-drill`.

## Key elements
- **Config block**: derives `ID` (`boilerplate-bdrill<pid>`), a private `--internal` network, and a temp dir. `IMAGE` defaults to `boilerplate-backup:drill` and can be overridden with `BACKUP_DRILL_IMAGE`. Mongo, Garage and rclone image refs are scraped with `sed` from `compose.yaml` and `compose.backup-server.yaml`, so the drill uses the same pinned images as compose. The Gatus image can be overridden with `BACKUP_DRILL_GATUS_IMAGE`.
- `step`, `die`: print a step heading, and fail with `BACKUP DRILL FAILED: …`.
- `cleanup` (EXIT trap): removes containers and volumes labelled with `$ID`, the network, the image the drill built, and the temp dir. It prints `BACKUP DRILL PASSED` only if the exit code is 0 and `PASS=1`. Setting `BACKUP_DRILL_KEEP` skips the removal.
- `run`, `volume`: wrappers that add the `$ID` and `crew=boilerplate` labels, so cleanup can find the resources and a leftover can be traced to its owner.
- `backup_image <script> [args]`: runs one script from the backup image once, the way the `backup` service does. It is read-only, non-root (1000:1000), `--cap-drop ALL`, and mounts the secrets, CA, cache, repo and media-mirror. `EXTRA` adds extra docker flags, and `BACKUP_REPOSITORY` and `BACKUP_HEARTBEAT_URL` are passed through.
- `raw_size`, `data_blobs`: query the restic repository (`restic stats --mode raw-data`, `restic list blobs`) by sourcing the backup image's `common.sh` (installed under `/usr/local/lib/backup/`).
- `mongosh_root`: runs root-credentialed `mongosh` over TLS inside the database container.
- `wait_for_garage`: polls `/garage status` for up to 60 s.
- `throwaway`: starts a fresh no-auth Mongo (`restore-drill-db`) and a fresh Garage (`restore-drill-media`) as restore targets. The visible part of the file ends partway through this function.
- **Steps visible in the file**:
  - Build the backup image.
  - Generate random secrets.
  - Start Mongo as `compose.production.yaml` does (keyfile, TLS, the `backup` role from `mongo-init.js`).
  - Start Garage.
  - Seed three collections of 4000 docs each, plus a 2 MB random "photo" uploaded over S3 to `images/`.
  - Run backup 1, then a small change and backup 2, then backup 3 with no change.
  - Assert that the unchanged run adds at most 2 data blobs.

## Relationships
No graph neighbors are listed, so this script has no tracked dependency-graph links. It is a standalone entry point, run by `npm run backup:drill` and the `backup-drill` CI job.

## Notes
- Deduplication is measured in data blobs, not bytes. A byte threshold near one chunk's size (up to 8 MiB) would flap with the dump's size.
- Secret files are `chmod 0644` and the temp dirs `0755` so the non-root container user (1000) can read them. The secrets are random and the drill's own, and the live ones are never read.
- `MEDIA_KEY_ID` is a fixed drill-only Garage key ID. The Gatus endpoint accepts the fixed token `drill-token`.
- Everything runs on one `--internal` network, so containers have no outside access. The images must already be pullable or present locally.
- `set -euo pipefail` is on, and the script `cd`s to the repo root first.
