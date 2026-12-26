---
source: docker/boot-check.sh
source_sha256: 64a4229d3e972d060ba2da8abba11371eb36749afe6e448faa44b4193d754b19
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:23:48.209749+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/boot-check.sh

## Purpose
A smoke test for the production Docker image. It starts the image against a real Mongo container and checks two things a unit test can't. First, both the web entry and the worker entry boot under the production config gate and answer `/livez`. Second, the runtime user (`node`) cannot write under `/app/src`, because the code is root-owned. CI (the `boot` job in `ci.yml`) and developers run the same script, so the check can't drift between them.

## Key elements
- **Usage**: `docker build -f docker/Dockerfile --target runtime -t boot-check . && docker/boot-check.sh boot-check`. The first argument is the image name and is required.
- **`BOOT_CHECK_PORT`**: optional env var for the host port mapped to the app's port 3000 on `127.0.0.1`. The default is `3999`.
- **`cleanup` (EXIT trap)**: force-removes the app, worker and Mongo containers, removes the temporary network, and deletes the temp secrets directory, whatever the outcome.
- **Secrets setup**: writes 48 random bytes (base64) to one file per secret: `token_access`, `token_refresh`, `totp`, `pii`, `webhook`, `pseudonym`, `metrics`, `device_cookie`. The directory is `755` and the files `644`. They are mounted read-only at `/run/secrets`.
- **Mongo**: starts on a throwaway Docker network. The image reference is parsed with `sed` from the first pinned `docker.io/library/mongo:...@sha256:...` line in `compose.yaml`, which sits one directory above the script.
- **`run_args`**: the environment shared by the app and worker. It sets `NODE_ENV=production`, the DB URI, URL/CORS settings, the `NODE_*_FILE` secret paths and the `NODE_LEGAL_*` and support-contact values.
- **App container**: runs the image's default command and publishes port 3000.
- **Worker container**: runs `node --import tsx src/worker.ts` with the same arguments.
- **Liveness checks**:
  - The app is polled with host `curl` on `/livez`, up to 45 tries 2 s apart (about 90 s).
  - The worker is polled with `docker exec ... node -e fetch(...)` against `127.0.0.1:3010/livez`, with the same retry budget.
  - On timeout, the script dumps the container log to stderr and exits 1.
- **Write check**: `docker exec` tries to create a probe file under `/app/src`. If that succeeds, the script fails. Otherwise it prints the runtime user's name.

## Relationships
No graph neighbors. It reads `compose.yaml` (located relative to the script) for the pinned Mongo image. It expects an image built from `docker/Dockerfile` with the `runtime` target, and it is run by the CI `boot` job.

## Notes
- Queue and cache are deliberately not provided. They degrade rather than fail, and `/livez` never touches them.
- The container is deliberately not run with `--read-only`, unlike the production compose. That flag would make the write check pass on its own, and the check is meant to prove file ownership.
- The worker's `/livez` is checked from inside the container because the image has no `curl`. The worker listens on `NODE_WORKER_PORT` (default 3010), not 3000.
- No broker is configured for the worker, so it consumes nothing. The check only shows that it boots and passes the production config gate.
- Resource names include the script's PID (`$$`), so concurrent runs don't collide. The host port is the exception, and it is fixed unless `BOOT_CHECK_PORT` is set.
- The script uses `set -euo pipefail` and needs `docker`, `curl`, `base64 -w0` (GNU) and `seq` on the host.
