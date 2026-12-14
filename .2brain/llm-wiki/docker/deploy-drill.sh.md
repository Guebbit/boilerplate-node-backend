---
source: docker/deploy-drill.sh
source_sha256: 3584073db5b39086530eb6d10166e6760da62381c7b11086ec16c30a16366c80
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T06:50:28.977921+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/deploy-drill.sh

## Purpose
End-to-end drill of `docker/deploy.sh` against the real production compose file (`compose.yaml` + `compose.production.yaml`), using a throwaway client with generated secrets under the gitignored `clients/` directory. It checks a good deploy, a refused broken deploy with auto-rollback, and a manual `--rollback`. Run it with `npm run deploy:drill`. Docs: `docs/operate/deploy-and-rollback.md#the-drill`.

## Key elements
- **Setup variables**: `ENGINE` (`CONTAINER_ENGINE`, default `podman`), `CLIENT` (`boilerplate-deploy-drill-$$`), `PORT` (`DEPLOY_DRILL_PORT`, default 3996), `DIR` (`clients/$CLIENT`), `TMP` (temp dir), and `DEPLOY_TIMEOUT` (default 300, exported).
- **`cleanup`** (EXIT trap): runs `compose down -v --remove-orphans`, calls `drill_remove_project`, force-removes every tag in `DRILL_TAGS`, deletes `TMP`, and prints `DEPLOY DRILL PASSED` only if the exit code is 0 and `PASS=1`. If `DEPLOY_DRILL_KEEP` is set, it keeps everything and returns early.
- **`deploy`**: calls `docker/deploy.sh "$CLIENT" ...` with `DEPLOY_COMPOSE_OVERLAY` pointing at a labels overlay generated in the temp dir. It stores the exit code in `deploy_code` instead of aborting.
- **`derive`**: builds a derived image from `FIRST_IMAGE` plus extra Dockerfile lines, and records the tag for cleanup.
- **Helpers**: `step`, `die`, `container_of`, `running_image`.
- **Assertions**:
  - `assert_running`: the `app` image name ends with the expected tag.
  - `assert_log_tail`: the last line of `deploys.log` has the expected event and image.
  - `assert_alive`: `/livez` answers on the published loopback port.
  - `assert_worker_consuming` and `assert_heavy_worker_consuming`: ask `rabbitmqctl list_queues` in the `queue` container, polling up to 15 times. `worker.email.send` and `worker.image.digest` must each have exactly one consumer (`worker` and `worker-heavy` respectively).
  - `assert_prune_scoped`: builds tiny local images for two clients and runs `prune_images` and `prune_backup_images` from the sourced prune script. It checks that only client A's stale images are removed. Client B's images and the other drills' unscoped tags must survive.
- **Drill flow**:
  1. Check prune scoping.
  2. Create the client with `drill_make_client` and `drill_overlay`.
  3. Build and deploy image 1, then check the log, the running image, `/livez`, labels, and both worker consumers.
  4. Check that `app`, `worker`, `worker-heavy`, `cron` and `setup` have `*_FILE` secret paths in their environment and no plain-value duplicates.
  5. Deploy a broken image (CMD exits). Expect exit 1, an `auto-rollback` log entry, and image 1 running again.
  6. Deploy a second good image.
  7. Run `--rollback`. Expect a `rollback` log entry, image 1 running, and the `setup` container unchanged.

## Relationships
This file has no dependency-graph neighbors. At runtime it sources helper scripts (`drill_make_client`, `drill_overlay`, `drill_container_of`, `drill_remove_project` and `drill_assert_labelled` come from the drill library) and invokes the deploy script under test, but none of these are recorded as graph relationships.

## Notes
- It builds and names the first image itself. `deploy.sh` would tag it with the git sha, which another stack on the machine might use, and a deploy with no image prunes the client's old tags.
- The prune check is done separately because `deploy.sh` only runs the prunes on the build-here path, which these deploys never take.
- The `NODE_DEVICE_COOKIE_SECRET_FILE` check only runs if `src/modules/account` exists.
- It refuses to start if something already answers `/livez` on the port.
- `DEPLOY_DRILL_KEEP` skips all cleanup, including container removal.
- Every container must carry the `crew=boilerplate` label, added through the overlay that `deploy.sh` layers on.
