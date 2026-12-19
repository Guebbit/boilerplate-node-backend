---
source: docker/observability/loki-rules-test.sh
generated_at: 2026-12-19T04:20:26.046849+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/loki-rules-test.sh

## Purpose
A smoke test that proves the Loki alert rules load, parse and evaluate. `promtool` can't read LogQL, and `loki -verify-config` doesn't read rule files, so the script runs Loki itself. It starts a throwaway container from the image pinned in the compose file, with the production config and the rules mounted where compose mounts them. Then it asks the ruler what it loaded. It does not make a rule fire, and it does not assert the threshold.

## Key elements
- **Image lookup**: `sed` reads the first `grafana/loki:<tag>` image line from `compose.yaml`. The script exits 1 if none is found.
- **Container start**: `docker run -d` with the name `boilerplate-loki-rules-$$` and the label `crew=boilerplate`.
  - `-p 127.0.0.1::3100` publishes on a free loopback port, which the script reads back with `docker port`.
  - `--tmpfs /var/loki:mode=0777` stands in for the data volume compose provides.
  - The Loki config file is mounted read-only inside the container as `/etc/loki/loki-config.yaml`.
  - The app rules file is mounted read-only inside the container under the tenant directory `fake`, as `/var/loki/rules/fake/app.yaml`.
  - `-ruler.evaluation-interval=2s` makes the ruler evaluate immediately instead of after its default minute.
- **Readiness loop**: polls `/ready` for up to 60 s. On timeout it prints the last 20 container log lines and exits 1.
- **Rules loop**: polls `/prometheus/api/v1/rules` for up to 30 s. It passes when the response contains the group `BackendErrorLogs` and `"health":"ok"`. Otherwise it prints the response and the log lines matching "rule" or "error", then exits 1.
- **Cleanup trap**: on every exit, including failures, `docker rm -f` removes the container.

## Relationships
No graph neighbors, and no interactions with other indexed files are recorded. The script is standalone and is run directly with `bash`.

## Notes
- Run it with `bash docker/observability/loki-rules-test.sh`. It `cd`s to the repo root itself.
- It needs a container engine (`docker` or the podman shim) and `curl`.
- The container is started without `--rm`, so one that dies at start can still be read with `docker logs` before the trap removes it.
- The success check is a substring match on the raw JSON. It requires `BackendErrorLogs` to appear before a `"health":"ok"` in the response. It does not parse the JSON, and it ties the test to that group name.
- `/ready` takes about 15 s because the ring must settle.
