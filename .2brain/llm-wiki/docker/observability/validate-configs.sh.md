---
source: docker/observability/validate-configs.sh
source_sha256: eaa74183049fdcdd1bbc764578727c259256e4d2f128518205eff1c282b5aa57
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T04:21:01.854968+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/validate-configs.sh

## Purpose
A Bash script that validates the observability configs production runs (Loki, Alloy). If the `faro` profile exists, it also validates the Faro Alloy config and the nginx proxy snippet. Each check runs in a container using the image the repository pins. This way an image version bump and a config the new version rejects can't land separately. Dev-only configs are skipped, since a bad one fails immediately on `compose up`. Run it with `bash docker/observability/validate-configs.sh`. It needs `docker` or the podman shim.

## Key elements
- `image_in <file> <repository>`: uses `sed` to pull the first `image:` value matching `<repository>:<tag>` from a compose file. An optional `docker.io/` prefix is stripped, so `docker.io/grafana/loki` and `grafana/loki` both match.
- `check <label> <image> <docker run tail...>`:
  - Exits 1 with an error if the image is empty.
  - Prints `== label (image)`.
  - Runs `docker run --rm` with `docker/observability` mounted read-only at `/obs`, discarding stdout.
- Loki check: runs `loki -verify-config` against the Loki config file inside the `/obs` mount, using the `grafana/loki` image from the base compose file.
- Alloy production check: mounts the logs Alloy config as `/conf/logs.alloy` and runs `alloy validate /conf`. The image is `grafana/alloy` from the base compose file.
- Optional Faro block, run only if `docker/observability/alloy.faro.production.alloy` exists:
  - **Alloy Faro config:** validated with `ALLOY_FARO_ALLOWED_ORIGINS=https://example.com` set, so `sys.env` evaluates.
  - **nginx snippet:** the Faro nginx snippet under `docker/proxy` is included from a minimal generated `nginx.conf` and checked with `nginx -t`.

## Relationships
The graph lists no neighbors, so this script has no tracked dependencies on other files. It is a standalone entry point that reads the compose file, the Dockerfile and the config files at runtime.

## Notes
- The script runs `cd "$(dirname "$0")/../.."` first, so it can be invoked from any directory. It runs with `set -euo pipefail`.
- If an image can't be found, the script fails with a message rather than skipping the check. This includes the nginx image if the `AS docs` line in `docker/Dockerfile` doesn't match the exact pattern.
- Only the first matching `image:` line in the compose file is used.
- The Faro checks are skipped silently on tiers that lack `alloy.faro.production.alloy`.
- Success prints `validate-configs: all configs accepted`.
