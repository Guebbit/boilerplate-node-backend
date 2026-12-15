---
source: docker/observability/validate-configs.sh
generated_at: 2026-12-14T09:43:30.550109+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/validate-configs.sh

## Purpose
A Bash script that validates the observability configs production runs (Loki, Alloy) and, if the `faro` profile exists, its Alloy config and nginx proxy snippet. Each config is checked with the image the repository pins, so an image version bump and a config the new version rejects can't land separately. Dev-only configs are skipped, since a bad one fails immediately on `compose up`. Run it with `bash docker/observability/validate-configs.sh`. It needs a container engine (`docker`, or the podman shim).

## Key elements
- **`image_in file repository`**: uses `sed` to pull the first `image:` line matching `<repository>:<tag>` out of a compose file. It tolerates an optional registry-host prefix of `docker.io/`.
- **`check label image docker-run-args...`**: fails with an error if the image is empty. Otherwise it prints `== label (image)` and runs `docker run --rm` with the `docker/observability` folder mounted read-only at `/obs`, discarding stdout.
- **Loki check**: takes the `grafana/loki` image from the base compose file and runs it with `-config.file=/obs/loki.config.yaml -verify-config`. The path is inside the container, where `/obs` is the mounted `docker/observability` folder.
- **Alloy production check**: takes the `grafana/alloy` image from the base compose file. It mounts the logs Alloy config as `/conf/logs.alloy` and runs `alloy validate /conf`.
- **Faro checks**: run only if `docker/observability/alloy.faro.production.alloy` exists.
  - Alloy Faro config: validated with `ALLOY_FARO_ALLOWED_ORIGINS=https://example.com` set, because the config reads that variable via `sys.env`.
  - nginx snippet: the Faro proxy snippet in the `docker/proxy` folder is included from a minimal generated `nginx.conf` and tested with `nginx -t`.

## Relationships
The graph lists no neighbors, so the script has no tracked dependencies on other files. It does read some files by path at run time: the base compose file (for the pinned Loki and Alloy images), `docker/Dockerfile` (for the pinned nginx image, taken from the `FROM ... nginx:... AS docs` line), and the config files it validates.

## Notes
- It runs `cd "$(dirname "$0")/../.."`, so paths are relative to the repo root wherever it is invoked from.
- It uses `set -euo pipefail`. A missing image match aborts with `validate-configs: no image found for <label>`.
- The `image_in` regex requires `image:` to be indented by at least one space.
- The nginx image is matched by a strict `FROM ... AS docs` pattern, so changing that stage name or the registry prefix breaks the lookup.
- The script prints `validate-configs: all configs accepted` only if every check passes.
