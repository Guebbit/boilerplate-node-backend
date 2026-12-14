---
source: docker/deploy-prune.sh
source_sha256: 67d8aed7cb0534b7b2850f700e0d028fc6f0e1f5e69815ac32e48e2bd8b2c4c9
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T06:50:39.094108+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/deploy-prune.sh

## Purpose
Defines the two image-prune helpers used during a deploy. Per its header comment, `docker/deploy.sh` and `docker/deploy-drill.sh` source this file. Both functions touch only the current client's repositories (`boilerplate-api-<client>`, `boilerplate-backup-<client>`). This means a deploy for one client never deletes an image that another client on the same host may need for a rollback.

## Key elements
- `prune_images()` is for the no-registry path only. It builds a keep list from the third column of `$log_file`, de-duplicated and cut to the last `$KEEP` entries. It then lists local images filtered by `reference=$IMAGE_REPO` and runs `rmi` on every tag of this repository that isn't in the keep list. The `latest` tag is always skipped.
- `prune_backup_images()` removes this client's `$BACKUP_REPO` images, except `latest` and the image named by `BACKUP_IMAGE` (the one this deploy runs). `BACKUP_IMAGE` is optional and defaults to empty.

## Relationships
No neighbors in the dependency graph. The file is a sourced library with no dependencies of its own.

The caller must provide `ENGINE`, `KEEP`, `IMAGE_REPO`, `BACKUP_REPO` and `log_file`, and optionally `BACKUP_IMAGE`.

## Notes
- Both functions strip a leading `localhost/` from image names before comparing. Podman reports local builds with that prefix.
- The `reference` filter selects images, then lists every tag of each one. Two clients that built the same sha share one image id, so the other client's tags also show up in the listing. A `case` guard skips any tag that doesn't start with `<REPO>:`.
- `rmi` output and errors are discarded, and failures are ignored (`|| true`). An image still used by a container can't be removed and is silently left in place.
- `latest` is kept for the backup repo because the docs tell you to build that tag by hand. It is also kept for the API repo.
