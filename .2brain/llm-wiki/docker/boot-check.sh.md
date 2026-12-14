---
source: docker/boot-check.sh
source_sha256: 5621e40f583946d4914958ba732d007b69d67d94c3194f7f022fe7f004955e71
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T06:49:48.267650+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/boot-check.sh

## Purpose
A smoke test for the production Docker image. It boots the image against a real MongoDB and checks two things a unit test can't. First, both the web entry and the worker entry start (production config validation included) and answer `/livez`. Second, the runtime user (`node`) can't write under `/app/src`, because the code is root-owned. CI and developers run the same script, so the two can't drift apart.

## Key elements
- **Usage**: `docker/boot-check.sh <image>`. The image argument is required. `BOOT_CHECK_PORT` sets the host port (default `3999`). Build the image first with `docker build -f docker/Dockerfile --target runtime -t boot-check .`.
- **Resource setup**: creates a per-PID Docker network and containers named `boot-check-{net,mongo,app,worker}-$$`. It also creates a temp directory of throwaway secret files.
- **`cleanup` trap** (on `EXIT`): force-removes the three containers, removes the network, and deletes the secrets directory.
- **Secrets**: random base64 files `pii` and `pseudonym`, mounted read-only at `/run/secrets`. They are chmod 755/644 because the container's `node` user isn't the runner's uid.
- **Mongo image**: parsed with `sed` from the first pinned `docker.io/library/mongo:...@sha256:...` line in the compose file one directory above the script's own directory.
- **`run_args`**: the shared environment for app and worker: `NODE_ENV=production`, `NODE_DB_URI`, `NODE_URL`, `NODE_FRONTEND_URL`, `NODE_CORS_ORIGIN`, `NODE_PII_ENCRYPTION_KEY_FILE`, `NODE_PSEUDONYM_KEY_FILE` and `NODE_SUPPORT_EMAIL`.
- **App container**: runs the image's default command, with port 3000 published on `127.0.0.1:$port`.
- **Worker container**: runs `node --import tsx src/worker.ts` from the same image.
- **Checks**:
  1. Polls the app's `/livez` from the host with `curl`, up to 45 tries 2 s apart (about 90 s).
  2. Runs `docker exec` to attempt creating a marker file under `/app/src` and fails if that write succeeds.
  3. Polls the worker's `/livez` via `node -e fetch(...)` inside the container, on `127.0.0.1:3010`, with the same retry budget.
- On a timeout, it prints the container log to stderr and exits 1.

## Relationships
It has no graph neighbors and no tracked dependencies on other files in the graph. It reads the compose file for the pinned Mongo image and targets the `runtime` stage of `docker/Dockerfile`. Its header comment says a CI job runs it.

## Notes
- The app container deliberately has no `--read-only`, unlike the production compose. That flag alone would make the write check pass, and the check is about file ownership, not the mount.
- Only Mongo is started. The queue and cache are left out on purpose, because they degrade gracefully and `/livez` never touches them. The worker has no broker configured, so it consumes nothing.
- The worker's check runs inside the container because the image has no `curl`. It uses port 3010, which the script describes as `NODE_WORKER_PORT`'s default. The script doesn't set that variable.
- The compose image extraction depends on a specific line format, and it takes only the first `mongo:` match.
- The script uses `set -euo pipefail`, and cleanup runs whatever the outcome.
