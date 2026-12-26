---
source: docker/observability/validate-configs.sh
source_sha256: eaa74183049fdcdd1bbc764578727c259256e4d2f128518205eff1c282b5aa57
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:25:53.759826+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/validate-configs.sh

## Purpose
A Bash script that validates the observability configs production runs (Loki and Alloy). When a `faro` profile exists, it also validates the Faro Alloy config and the nginx proxy snippet for it. Each config is checked with the image the repository pins. This means an image version bump and a config the new version rejects can't land separately. Dev-only configs are skipped, because a bad one fails immediately on `compose up`. Run it with `bash docker/observability/validate-configs.sh`. It needs a container engine (`docker`, or the podman shim).

## Key elements
- **`image_in file repository`**: uses `sed` to pull the first `image:` entry matching `<repository>:<tag>` from a compose file. It accepts an optional `docker.io/` prefix, so `docker.io/grafana/loki` and `grafana/loki` both match.
- **`check label image args...`**: exits with an error if the image is empty. Otherwise it prints `== label (image)` and runs `docker run --rm` with the `docker/observability` folder mounted read-only at `/obs` in the container. The remaining arguments are the run tail, and stdout is discarded.
- **Loki check**: the image comes from `compose.yaml` (`grafana/loki`). It runs `-config.file=/obs/loki.config.yaml -verify-config`, where `/obs/loki.config.yaml` is the mounted `loki.config.yaml` from the observability folder.
- **Alloy production check**: the image comes from `compose.yaml` (`grafana/alloy`). It mounts `alloy.logs.config.alloy` as `/conf/logs.alloy` and runs `alloy validate /conf`.
- **Faro checks**: these run only if `docker/observability/alloy.faro.production.alloy` exists.
  - Alloy Faro config: validated with `ALLOY_FARO_ALLOWED_ORIGINS=https://example.com` set, because the config reads that variable through `sys.env`.
  - nginx Faro snippet: `faro.nginx.conf` from `docker/proxy` is included from a minimal generated `nginx.conf` and checked with `nginx -t`.

## Relationships
No graph neighbors; the script is standalone and is run directly. It does not import or call other scripts. It only reads config and build files by path (the compose file, the Dockerfile, and the config files named above) and passes them to containers for validation.

## Notes
- The script runs `set -euo pipefail` and `cd`s to the repository root (two levels above the script), so it can be invoked from any directory.
- Image discovery depends on regex matches. `image_in` only matches indented `image:` lines. The nginx pattern, applied to `docker/Dockerfile`, requires the exact `FROM docker.io/library/nginx:<tag> AS docs` form. If a match fails, the image is empty and `check` aborts with "no image found".
- Only the first matching image line in the compose file is used.
- On success it prints `validate-configs: all configs accepted`.
