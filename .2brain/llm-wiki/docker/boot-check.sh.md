---
source: docker/boot-check.sh
generated_at: 2026-12-19T05:57:03.345911+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/boot-check.sh

## Purpose
A smoke test for the production Docker image. It starts the image against a real Mongo container and checks two things a unit test can't. First, both the web entry and the worker entry boot under the production config gate and answer `/livez`. Second, the runtime user (`node`) cannot write under the `src/` directory of the app, because the code is root-owned. CI and developers run the same script, so the check can't drift between the two.

## Key elements
- **Usage**: `docker/boot-check.sh <image>`. The image argument is required. Build the image first with `docker build -f docker/Dockerfile --target runtime -t boot-check .`.
- **Environment knob**: `BOOT_CHECK_PORT` sets the host port bound to the app's port 3000 on `127.0.0.1`. It defaults to 3999.
- **`cleanup` trap**: on exit, it force-removes the app, worker and Mongo containers, removes the per-run Docker network, and deletes the temp secrets dir. Names are suffixed with the shell PID.
- **Secrets setup**: creates a temp dir with one random 48-byte base64 file for each of `token_access`, `token_refresh`, `totp`, `pii`, `webhook`, `pseudonym`, `metrics` and `device_cookie`. The dir is mode 755 and the files are 644, so the container's `node` user can read them.
- **Mongo image selection**: `sed` extracts the first pinned `docker.io/library/mongo:...@sha256:...` image line from the `compose.yaml` that sits one directory above the script's own directory. That container is started on a dedicated network.
- **`run_args`**: the environment shared by the app and worker containers. It includes:
  - `NODE_ENV=production`
  - `NODE_DB_URI` pointing at the Mongo container
  - URL and CORS values
  - `NODE_*_FILE` secret paths mounted read-only at `/run/secrets`
  - Placeholder legal and support contact values
- **App container**: runs with the image's default command and publishes port 3000 on `127.0.0.1:$BOOT_CHECK_PORT`. It does not use `--read-only`.
- **Worker container**: the same image, run with `node --import tsx src/worker.ts`.
- **Liveness poll (app)**: curls `/livez` from the host, up to 45 tries 2 s apart (about 90 s). On failure it dumps the container logs and exits 1.
- **Write check**: `docker exec` tries to create a probe file under the app's `src/` directory. If that succeeds, the script fails.
- **Liveness poll (worker)**: runs `node -e fetch(...)` inside the worker container against `http://127.0.0.1:3010/livez`, with the same 45 × 2 s retry. On failure it dumps the worker's logs and exits 1.

## Relationships
No graph neighbors. At runtime it reads the repository's `compose.yaml` only to get the pinned Mongo image. It expects the `runtime` target of `docker/Dockerfile` to produce the image. Its header comment says it is run by the `boot` CI job.

## Notes
- The queue and cache are deliberately not started. They degrade rather than fail, and `/livez` never touches them.
- `--read-only` is intentionally omitted. It would make the write check pass regardless of file ownership, and the check is about who owns the code.
- The worker's `/livez` is polled inside the container because the image has no `curl`. The worker listens on `NODE_WORKER_PORT`, which defaults to 3010 and is separate from the API's port 3000.
- No broker is configured for the worker, so it consumes nothing. The check only proves that it boots.
- The Mongo image is parsed from `compose.yaml` with a regex. It expects an `image: docker.io/library/mongo:<tag>@sha256:<digest>` line with leading spaces, and a change in that format would break the extraction.
- The script uses `set -euo pipefail`. Success is shown by the `boot-check:` echo lines, and every failure exits 1.
