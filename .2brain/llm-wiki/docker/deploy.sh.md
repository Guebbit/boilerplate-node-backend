---
source: docker/deploy.sh
source_sha256: 50db5de193a051ece23226ddc05ce3b2c2c6326c2cae91ce1bef2c669b043e39
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:37:54.253340+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/deploy.sh

## Purpose

Deploys one client's production compose stack, verifies it came up healthy, and automatically restores the previous good image if it did not. It also supports a manual `--rollback`. It exists because `podman-compose`'s `up --wait` exits 0 for crashed or unhealthy containers, so health is polled from `inspect` instead.

## Key elements

- **Usage:** `docker/deploy.sh <client> [image]` deploys. With no image it builds `app` locally, tagged with the git short sha (`-dirty` if the tree has changes). `docker/deploy.sh <client> --rollback` re-runs the previous good image.
- **Client validation:** `<client>` must be a valid image-name component (`^[a-z0-9]+([_-][a-z0-9]+)*$`). `clients/<client>/.env` must exist. Bad usage exits 64.
- **Environment:** `CONTAINER_ENGINE` (podman by default, or docker), `DEPLOY_TIMEOUT` (default 240s), `DEPLOY_KEEP` (default 5), `DEPLOY_COMPOSE_OVERLAY` (drill hook only), and `COMPOSE_PROFILES`.
- **`compose`:** wraps `$ENGINE compose` with `--env-file clients/<client>/.env` and `-f compose.yaml -f compose.production.yaml` (plus the optional overlay). `COMPOSE_PROJECT_NAME` is set to the client.
- **`container_of` / `state_of`:** find a service's container by compose labels and print `<status> <exit> <restarts> <health>`.
- **`probe_ready`:** runs `fetch('/readyz')` with node inside `app`, because the image has no curl.
- **`wait_healthy <full|partial>`:** polls every 3s until the timeout.
  - `full` also requires `setup` to have exited 0, and `backup` to be running when its profile is active.
  - `partial` checks only `app`, `worker`, `worker-heavy` and `cron`.
  - It fails fast on any restart, on an exited, dead or removing container, or on an unhealthy one. Success requires nothing pending and `/readyz` answering.
- **`service_active`:** checks `compose config --services` output, so profile handling is left to compose.
- **`record` / `current_good` / `previous_good`:** `clients/<client>/deploys.log` holds lines of `<UTC time> <deploy|auto-rollback|rollback> <image>`. The last line is the current good image. The previous good is the latest image that differs from it.
- **`run_previous`:** runs `compose up -d --no-build --no-deps` for `app`, `worker`, `worker-heavy` and `cron` only, so there is no `setup` and no data changes.
- **`show_logs`:** prints the last 40 log lines per service, plus the database's health-probe log.
- **Exit codes:** 0 means good. 1 means the new image failed and the previous one is running again. 2 means nothing healthy is running.

## Relationships

None. The dependency graph lists no neighbors for this file. It is a standalone entry-point script.

## Notes

- The script `cd`s to the repo root, and an explicit `-f` disables compose's auto-load of `compose.override.yaml`, so the dev stack cannot be layered onto a server.
- A deploy is rolled back only if there was a previous log entry. Without one, a failed first deploy exits 2.
- If `backup` is in the active profiles, its image is always built locally as `boilerplate-backup-<client>:<sha>` and passed through `BACKUP_IMAGE`, even when an explicit `app` image is given.
- `APK_REFRESH` (ISO week) is exported as a build cache key, so weekly deploys of the same sha still pick up OS package updates.
- With an explicit image, the script pulls only if the image is not already on the host. Pruning of local `app` images runs only for sha-tagged local builds.
- A failure of `compose up` does not exit. It prints the logs and continues to `wait_healthy`, which then takes the normal failure and rollback path.
