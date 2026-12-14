---
source: docker/observability/validate-configs.sh
generated_at: 2026-12-14T06:55:06.429587+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/validate-configs.sh

## Purpose
A Bash script that validates the observability configs production runs (Loki, Alloy) and, if the `faro` profile exists, the Faro Alloy config and its nginx proxy snippet. Each config is checked with the container image the repository pins. This keeps an image version bump and a config the new version rejects from landing separately. Dev-only configs are skipped because a bad one fails at once on `compose up`.

Run it with `bash docker/observability/validate-configs.sh`. It needs a container engine (`docker`, or the podman shim).

## Key elements
- **`image_in file repository`**: uses `sed` to pull the first `image:` line matching `repository:<tag>` from a compose file. An optional `docker.io/` prefix is stripped, so `docker.io/grafana/loki` and `grafana/loki` both match.
- **`check label image ...`**: fails with an error if the image is empty. Otherwise it prints `== label (image)` and runs `docker run --rm` with `docker/observability` mounted read-only at `/obs`. The remaining arguments are the run tail, and output is discarded.
- **Loki check**: uses the `grafana/loki` image from `compose.yaml` and runs `-config.file=/obs/loki.config.yaml -verify-config`. Inside the container, `/obs` is the mounted `docker/observability` folder.
- **Alloy production check**: uses the `grafana/alloy` image from `compose.yaml`. It mounts `alloy.logs.config.alloy` as `/conf/logs.alloy` and runs `alloy validate /conf`.
- **Faro checks**: run only if `docker/observability/alloy.faro.production.alloy` exists.
  - Alloy: validates the Faro config with `ALLOY_FARO_ALLOWED_ORIGINS=https://example.com` set, because the config reads that variable via `sys.env`.
  - nginx: takes the image from the `FROM ... AS docs` line in `docker/Dockerfile`. It mounts `docker/proxy`, writes a minimal `nginx.conf` that includes `/proxy/faro.nginx.conf`, and runs `nginx -t`.
- Prints `validate-configs: all configs accepted` on success.

## Relationships
This file has no graph neighbors and no other file imports or calls it. It is a standalone script that reads config and compose files by path, as described above.

## Notes
- It uses `set -euo pipefail` and `cd`s to the repository root (two levels above the script), so it can be run from any directory.
- A missing image, such as no matching `image:` line or no nginx `docs` stage, aborts with `validate-configs: no image found for <label>`.
- The Loki check passes the image name twice, once for `check` and once as the image argument in the `docker run` tail.
- The Alloy production check validates only the logs config. The comment says production also loads an optional audit forwarder, which is empty by default and not mounted here.
