---
source: docker/boot-check.sh
generated_at: 2026-12-14T09:36:48.156571+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/boot-check.sh

## Purpose
A smoke test for the production Docker image. It boots the image against a real Mongo container and checks two things unit tests cannot: that the web entry and the worker entry both start under the production config gate and answer `/livez`, and that the runtime user (`node`) cannot write under `/app/src` because the code is root-owned. The script's header says CI (a `boot` job) and developers run the same script, so the check cannot drift between them.

## Key elements
- **Usage**: `docker/boot-check.sh <image>`. The image argument is required. `BOOT_CHECK_PORT` sets the host port and defaults to 3999. The image is built with `docker build -f docker/Dockerfile --target runtime -t boot-check .`.
- **`cleanup` trap**: on exit, force-removes the app, worker and mongo containers, removes the network, and deletes the temp secrets directory.
- **Secrets**: generates one random base64 file for each of eight `NODE_*_FILE` secrets (token access/refresh, TOTP, PII, webhook, pseudonym, metrics, device cookie). They are world-readable because the container's `node` user is not the runner's uid.
- **Mongo container**: the image reference comes from the first pinned `docker.io/library/mongo:...@sha256:...` line in `compose.yaml`, found with `sed`. It runs on a per-PID private network.
- **`run_args`**: the shared environment for app and worker. It includes production `NODE_ENV`, the DB URI, URL and CORS settings, the secret file paths, and the legal and support identity variables.
- **App container**: runs the image's default command and publishes port 3000 on `127.0.0.1:${port}`.
- **Worker container**: runs `node --import tsx src/worker.ts` from the same image.
- **App liveness check**: polls `/livez` with `curl` every 2 s, up to 45 times (about 90 s). On failure it dumps the container log and exits 1.
- **Write check**: `docker exec` tries to `touch` a marker file under `/app/src` in the app container. The script fails if the touch succeeds.
- **Worker liveness check**: runs `fetch` on `http://127.0.0.1:3010/livez` inside the worker container, with the same polling budget and log dump on failure.

## Relationships
It has no graph neighbors and is self-contained as far as the dependency graph goes. At runtime it reads the pinned Mongo image reference from `compose.yaml` and expects an image built from the `runtime` target of `docker/Dockerfile`.

## Notes
- The app container deliberately omits `--read-only`, unlike the production compose. That flag alone would make the write check pass, and the check is meant to test file ownership.
- Queue and cache are deliberately not started. They degrade rather than fail, and `/livez` never touches them.
- No broker is configured for the worker, so it consumes nothing. The test only shows that it boots and serves `/livez`.
- The worker's `/livez` is on `NODE_WORKER_PORT` (default 3010), not 3000. The check runs inside the container via Node's `fetch` because the image has no `curl`.
- The script uses `set -euo pipefail`. Resource names include `$$` so that concurrent runs do not collide.
- The Mongo image lookup depends on the `image:` line format in `compose.yaml`. If that format changes, the `sed` pattern returns nothing.
