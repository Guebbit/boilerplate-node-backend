---
source: docker/observability/loki-rules-test.sh
generated_at: 2026-12-14T06:53:41.587665+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/loki-rules-test.sh

## Purpose
A smoke test that proves the Loki alert rules load, parse and evaluate. `promtool` can't read LogQL and `loki -verify-config` doesn't read rule files, so the script runs Loki itself. It starts a throwaway container from the image pinned in `compose.yaml`, with the production config and the rules mounted where compose mounts them. It then checks that the ruler lists the rule group as healthy. It does not check that any rule fires or what its threshold is.

## Key elements
- **Image lookup:** a `sed` over `compose.yaml` takes the first `grafana/loki:<tag>` image. The script exits 1 if none is found.
- **Container setup:**
  - It is named `boilerplate-loki-rules-$$` and labelled `crew=boilerplate`.
  - It publishes port 3100 on a free loopback port (`-p 127.0.0.1::3100`), which the script reads back with `docker port`.
  - It mounts `/var/loki` as a world-writable `--tmpfs`.
  - It mounts `loki.config.yaml` read-only as the Loki config at `/etc/loki/loki-config.yaml`.
  - It mounts `loki.app.rules.yaml` read-only inside the container, under the `fake` tenant directory in the rules folder.
  - It passes `-ruler.evaluation-interval=2s` so the first evaluation happens quickly.
- **Cleanup:** an `EXIT` trap runs `docker rm -f` on every exit. The container is started without `--rm`, so one that dies at start can still be read with `docker logs`.
- **Readiness wait:** it polls `/ready` for up to 60 s. On timeout it prints the last 20 log lines and exits 1.
- **Rule check:** it polls `/prometheus/api/v1/rules` for up to 30 s. It succeeds when the response contains the group `"name":"BackendErrorLogs"` followed by `"health":"ok"`. Otherwise it prints the response and the filtered logs (`rule` or `error`) and exits 1.

## Relationships
This file has no graph neighbors and no other file calls it. It reads the Loki config and rules files by path, and the Loki image tag from the compose file, but these are not tracked as dependency-graph links.

## Notes
- Run it with `bash docker/observability/loki-rules-test.sh`. It `cd`s to the repo root itself.
- It needs a container engine (`docker`, or the podman shim) and `curl`.
- The match is a plain string match on the JSON, not a JSON parse. It is hard-coded to the group name `BackendErrorLogs`, so renaming that group in the rules file breaks the test.
- Loki takes about 15 s to become ready, so a run is not instant.
