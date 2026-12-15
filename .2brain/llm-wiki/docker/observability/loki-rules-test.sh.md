---
source: docker/observability/loki-rules-test.sh
generated_at: 2026-12-14T09:40:21.293233+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/loki-rules-test.sh

## Purpose
A smoke test that proves the Loki alerting rules load and parse. `promtool` can't read LogQL and `loki -verify-config` doesn't read rule files, so the script starts a throwaway Loki container and asks its ruler about the rules. It does not make a rule fire or assert the threshold.

## Key elements
- **Image discovery**: extracts the `grafana/loki:<tag>` image from `compose.yaml` with `sed`, so the test uses the same image compose pins. It exits with an error if none is found.
- **Throwaway container**: `boilerplate-loki-rules-$$`, labelled `crew=boilerplate`. It publishes port 3100 on a free loopback port (read back with `docker port`). It mounts the production `loki.config.yaml` and `loki.app.rules.yaml` (the latter inside the container under `/var/loki/rules/fake/`). It runs with `-ruler.evaluation-interval=2s` so the first evaluation happens quickly, and uses a `--tmpfs /var/loki` data directory.
- **Cleanup**: an `EXIT` trap runs `docker rm -f` on every exit, failures included. The container is started without `--rm`, so its logs can still be read if it dies at start.
- **Readiness wait**: polls `/ready` for up to 60 s. On timeout it prints the last 20 log lines and exits 1.
- **Rule check**: polls `/prometheus/api/v1/rules` for up to 30 s. It passes when the response contains group `BackendErrorLogs` followed by `"health":"ok"`. On failure it prints the response and the filtered container logs, then exits 1.

## Relationships
No graph neighbors; the script is standalone. It reads a few files directly by path, outside the dependency graph: `compose.yaml` for the image pin, plus `loki.config.yaml` and `loki.app.rules.yaml` from the same directory.

## Notes
- Run it with `bash docker/observability/loki-rules-test.sh`. It `cd`s to the repo root itself.
- It needs a container engine (`docker` or the podman shim) and `curl`.
- The pass condition is a string match on the JSON, not a parsed result, and it is hardcoded to the group name `BackendErrorLogs`. Renaming that group in the rules file breaks the test.
- `health` stays `unknown` until the first evaluation. A failing query shows up as `err` with a message.
- Loki takes about 15 s to become ready, so expect a run of roughly that length or more.
