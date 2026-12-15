---
source: docker/deploy-drill.sh
source_sha256: f0ccb900fb6a157c71453ee276f118b41d0910f5070eba0723a8ed03355e62bd
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:37:25.924434+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/deploy-drill.sh

## Purpose
End-to-end drill that proves `docker/deploy.sh` against the real production compose file (`compose.yaml` + `compose.production.yaml`) using a throwaway client with generated secrets. It covers three scenarios: a good first deploy, a broken image that is refused and auto-rolled back (exit 1), and a second good deploy followed by `--rollback`. Everything it creates is removed at the end, whatever happened. Run it with `npm run deploy:drill`; docs are in `docs/operate/deploy-and-rollback.md#the-drill`.

## Key elements
- **Config**: `CONTAINER_ENGINE` (default `podman`), `DEPLOY_DRILL_PORT` (default 3996), `DEPLOY_TIMEOUT` (default 300), and `DEPLOY_DRILL_KEEP` (skips cleanup). The client is named `boilerplate-deploy-drill-$$` and lives under `clients/` (gitignored).
- `step` / `die`: print a heading / fail the drill with `DEPLOY DRILL FAILED`.
- `cleanup` (EXIT trap): runs `compose down -v --remove-orphans`, calls `drill_remove_project`, force-removes every tag in `DRILL_TAGS`, deletes the temp dir, and prints `DEPLOY DRILL PASSED` only if the exit code is 0 and `PASS=1`.
- `deploy`: runs `docker/deploy.sh "$CLIENT" ...` with `DEPLOY_COMPOSE_OVERLAY` pointing at the labels overlay. It stores the exit code in `$deploy_code` rather than aborting.
- `container_of`, `running_image`, `assert_running`: locate a service's container and check which image `app` runs.
- `assert_log_tail`: checks that the last line of `deploys.log` has the expected event and image.
- `assert_alive`: checks that `/livez` answers on the loopback port.
- `assert_worker_consuming` / `assert_heavy_worker_consuming`: poll RabbitMQ (`rabbitmqctl list_queues`) until `worker.email.send` and `worker.image.digest` each have exactly one consumer (`worker` and `worker-heavy` respectively).
- `assert_worker_scrape`: executes inside the worker container to check that `/observability/metrics` returns 401 without the bearer token and 200 with it.
- `assert_prune_scoped`: builds tiny local images for two clients and sources `docker/deploy-prune.sh`. It runs `prune_images` and `prune_backup_images` for client A and checks that only A's stale images are removed. B's images and the other drills' unscoped tags must survive.
- `derive`: builds a variant of the first image with extra Dockerfile lines and registers its tag for cleanup.

## Relationships
This file has no tracked graph neighbors. It is a standalone entry point, run through `npm run deploy:drill`.

## Notes
- The first image is built and named here, as `boilerplate-api:deploy-drill-$$`, not left to `deploy.sh`. Its default git-sha tag could collide with another stack on the machine, and a deploy with no image prunes the client's old images.
- The prunes are tested separately because `deploy.sh` runs them only on the build-here path, which the drill's deploys never take.
- A secret-hygiene step checks that `app`, `worker`, `worker-heavy`, `cron` and `setup` receive secrets as `*_FILE` paths. It fails if a `NAME_FILE` secret also appears as `NAME=` in the environment. The device-cookie check runs only if `src/modules/account` exists.
- Broken-image deploy: the image is the first image with a CMD that exits (`process.exit(1)`).
- Every container is expected to carry the `crew=boilerplate` label, applied through the overlay that `deploy.sh` layers on.
- The script refuses to start if `/livez` already answers on the chosen port.
