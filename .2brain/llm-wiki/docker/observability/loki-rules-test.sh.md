---
source: docker/observability/loki-rules-test.sh
source_sha256: 5bed63ec1cfbf2a4ad50340485e6a47234619cc0fcb76b0f7dcc60577d78cf5c
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T05:58:34.765230+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/loki-rules-test.sh

## Purpose
A smoke test that proves the Loki alert rules load, parse and evaluate. `promtool` can't read LogQL and `loki -verify-config` doesn't read rule files, so the script runs Loki itself. It starts a throwaway container from the image pinned in the compose file, using the production config and the rules file mounted where compose mounts them. It then asks the ruler for its rule groups. It does not make a rule fire, and it does not assert the threshold.

## Key elements
- **Image lookup:** `sed` pulls the first `grafana/loki:<tag>` image from `compose.yaml`. The script exits 1 if none is found.
- **Container setup:**
  - Runs `docker run -d` with the name `boilerplate-loki-rules-$$` and the label `crew=boilerplate`.
  - Publishes port 3100 on a free loopback port (`127.0.0.1::3100`), which is read back with `docker port`.
  - Mounts the local Loki config file read-only as the container's Loki config.
  - Mounts the local app rules file read-only under the container's `rules` directory, in the tenant folder `fake`.
  - Mounts `/var/loki` as a world-writable `--tmpfs`.
  - Passes `-ruler.evaluation-interval=2s` so evaluation happens right away.
- **Cleanup trap:** `docker rm -f` runs on every exit. The container is started without `--rm`, so its logs can still be read if it dies at start.
- **Readiness wait:** polls `/ready` for up to 60 s. On timeout it prints the last 20 log lines and exits 1.
- **Rule check:** polls `/prometheus/api/v1/rules` for up to 30 s. It passes when the response contains the group `BackendErrorLogs` followed by `"health":"ok"`. Otherwise it prints the response and the filtered logs (`rule` or `error`), then exits 1.
- **Success output:** `loki-rules-test: the rules load, parse and evaluate`.

## Relationships
No graph neighbors are listed, and the script has no code-level dependencies on other files. It reads the compose file, the Loki config and the app rules file only by path, as described above.

## Notes
- Run it with `bash docker/observability/loki-rules-test.sh`. It `cd`s to the repo root itself.
- It needs a container engine (`docker` or the podman shim) and `curl`.
- The check matches on the hard-coded group name `BackendErrorLogs`. Renaming the group in the rules file breaks the test.
- The matching is a plain string match on the raw JSON, so `"health":"ok"` just has to appear after the group name in the response.
- Loki takes about 15 s to become ready.
- `health` stays `unknown` until the first evaluation. A failing query reports `err`.
