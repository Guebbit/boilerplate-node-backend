---
source: docker/deploy-prune.sh
source_sha256: 67d8aed7cb0534b7b2850f700e0d028fc6f0e1f5e69815ac32e48e2bd8b2c4c9
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:37:36.394989+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/deploy-prune.sh

## Purpose
Defines the two image-prune steps of `docker/deploy.sh`. The file is meant to be sourced, and `docker/deploy-drill.sh` sources it too. Both prunes are scoped to the current client's repositories (`boilerplate-api-<client>` and `boilerplate-backup-<client>`). This keeps one client's deploy from deleting an image that another client on the same host may need for a rollback. Further operational docs are at `docs/operate/deploy-and-rollback.md`.

## Key elements
- `prune_images` is for the no-registry path only. It builds the keep list from the third column of `$log_file`, de-duplicated and cut to the last `$KEEP` entries. It then lists local images matching `$IMAGE_REPO` and runs `rmi` on every tag that is neither in the keep list nor `:latest`.
- `prune_backup_images` lists local images matching `$BACKUP_REPO`. It removes every tag except `:latest` and `BACKUP_IMAGE` (optional, defaults to empty).

Both functions:
- Strip a leading `localhost/` from the image name, because Podman reports local builds with that prefix and the log does not.
- Use a `case` guard to skip any tag outside the exact repository, so only this client's tags are touched.
- Send `rmi` output to `/dev/null` and ignore failures (`|| true`).

## Relationships
- It has no graph neighbors. Its header comment says it is sourced by the deploy scripts named in the Purpose section.
- The caller must provide `ENGINE`, `KEEP`, `IMAGE_REPO`, `BACKUP_REPO` and `log_file`. `BACKUP_IMAGE` is optional.

## Notes
- The `reference` filter matches whole images and then lists all of their tags. If two clients built the same sha, they share one image id, so the other client's tag appears in the listing. The `case` guard is what stops that tag from being removed.
- An image that a container is still using cannot be removed. The `rmi` fails silently and the image survives.
- `:latest` is always kept in both prunes. For backup images, the docs tell users to build that tag by hand.
- `ENGINE` is expanded unquoted (`$ENGINE`), so it is expected to be a simple command word such as docker or podman.
