---
source: docker/deploy.sh
source_sha256: 50db5de193a051ece23226ddc05ce3b2c2c6326c2cae91ce1bef2c669b043e39
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T06:51:02.707887+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/deploy.sh

## Purpose
Deploys one client's production compose stack, verifies it came up healthy, and automatically rolls back to the previous good image if it did not. It also supports an explicit `--rollback` mode. Every good state is recorded in a per-client deploy log, which is the only record of which image to go back to.

## Key elements
- **Usage**: `docker/deploy.sh <client> [image]` deploys. With no image, it builds `app` locally and tags it `boilerplate-api-<client>:<git sha>`, with `-dirty` appended if the tree has changes. `docker/deploy.sh <client> --rollback` re-runs the previous good image without running `setup`.
- **Exit codes**: `0` means good. `1` means the new image failed and the previous one is running again. `2` means nothing healthy is running. `64` means a usage error or a missing `clients/<client>/.env`.
- **Environment variables**:
  - `CONTAINER_ENGINE` is `podman` (default) or `docker`.
  - `DEPLOY_TIMEOUT` is in seconds (default 240).
  - `DEPLOY_KEEP` is the number of local images to keep (default 5).
  - `DEPLOY_COMPOSE_OVERLAY` is an extra compose file layered last, a drill hook that is never set on a server.
  - `COMPOSE_PROFILES` is read by compose. Enabling `backup` makes the deploy build and check the backup image too.
- `compose()`: wraps `$ENGINE compose` with the client's `.env` and `-f compose.yaml -f compose.production.yaml` (plus the overlay, if set). `COMPOSE_PROJECT_NAME` is set to the client name.
- `service_active()`: checks whether a service is in `active_services`, which comes from `compose config --services`. This lets compose resolve profiles itself.
- `build_sha()`: returns the short git sha, with `-dirty` appended for uncommitted changes.
- `container_of()` and `state_of()`: find a service's container by compose labels and return `<status> <exit code> <restarts> <health>` from `inspect`.
- `probe_ready()`: runs `fetch` of `/readyz` with `node -e` inside `app`, because the image has no curl.
- `wait_healthy <full|partial>`: polls every 3 seconds until the stack is healthy, and fails immediately on a clear fault or at the timeout.
  - Both scopes require `app`, `worker`, `worker-heavy` and `cron` to be running and not unhealthy, with zero restarts, and `/readyz` to answer.
  - `full` also requires `setup` to have exited 0, and `backup` to be up when its profile is active.
  - `partial` is used for rollbacks.
- `record()`, `current_good()`, `previous_good()`: append to and read the deploy log. Each line is `<UTC time> <deploy|auto-rollback|rollback> <image>`.
- `run_previous()`: sets `APP_IMAGE` and runs `up -d --no-build --no-deps` for `app`, `worker`, `worker-heavy` and `cron` only, so the data is never touched.
- `show_logs()`: tails 40 lines of each service's logs, then prints the database's health-probe output.
- **Main flow**:
  1. With an explicit image, it pulls only if the image is not already on the host. Without one, it runs `compose build app`.
  2. It reads the active services.
  3. If `backup` is active, it builds the backup image tagged `boilerplate-backup-<client>:<sha>`.
  4. It runs `compose up -d --no-build`.
  5. It runs `wait_healthy full`. On success it records `deploy` and prunes images. On failure it shows logs, then rolls back to the previous good image and records `auto-rollback`.

## Relationships
None of this file's graph neighbors are listed, so no dependency-graph interactions are documented. The script is self-contained: it runs from the repository root and drives the container engine directly.

## Notes
- **Explicit `-f` flags**: they disable compose's auto-load of `compose.override.yaml`, so the development stack can never be layered onto a server.
- **Health polling**: health is polled through `inspect` rather than `up --wait`. podman-compose 1.6 exits 0 even for crashed or unhealthy containers.
- **Restart count**: any restart count above 0 counts as a crash loop and fails the deploy.
- **Image pruning**: after a successful deploy, `prune_images` runs only when the image was built locally, not when one was passed in. `prune_backup_images` runs whenever a backup image was built. Both come from a helper script that this file sources.
- **Backup image**: it is always built from the local checkout and never comes from a registry.
- **Rollback target**: it is the newest log entry whose image differs from the current one. With no earlier entry, the script exits 2.
- **Cache refresh**: `APK_REFRESH` is the ISO week, used as a cache key so weekly deploys of the same sha still pick up OS package updates.
- **Compose failure**: a failing `compose up` does not abort the script. It prints logs and falls through to `wait_healthy`, which then fails.
- **Client name**: it must match `^[a-z0-9]+([_-][a-z0-9]+)*$`, so it is a valid image-name component.
