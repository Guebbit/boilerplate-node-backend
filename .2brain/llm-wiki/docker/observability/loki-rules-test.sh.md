---
source: docker/observability/loki-rules-test.sh
source_sha256: 5bed63ec1cfbf2a4ad50340485e6a47234619cc0fcb76b0f7dcc60577d78cf5c
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:14:20.122842+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/loki-rules-test.sh

## Purpose
A smoke test that proves the Loki alerting rules load, parse and evaluate. `promtool` can't read LogQL, and `loki -verify-config` doesn't read rule files, so the script starts a throwaway Loki container and asks its ruler. It does not check that a rule fires, and it does not assert the threshold.

Run it with `bash docker/observability/loki-rules-test.sh`. It needs a container engine (`docker` or the podman shim) and `curl`.

## Key elements
- **Image discovery**: runs `sed` over the repo's compose file to pull the first `grafana/loki:*` image tag, so the test uses the same image compose pins. It exits with an error if none is found.
- **Container start**: `docker run -d` with these settings:
  - The name is `boilerplate-loki-rules-$$` and the label is `crew=boilerplate`.
  - Port 3100 is published on a free loopback port (`127.0.0.1::3100`), which is read back with `docker port`.
  - `/var/loki` inside the container is a world-writable `--tmpfs`.
  - The production Loki config from the same directory is mounted read-only into the container as the Loki config file.
  - The Loki rules file from the same directory is mounted read-only under the container's `/var/loki/rules/fake/` directory.
  - `-ruler.evaluation-interval=2s` makes the ruler evaluate immediately.
- **Readiness wait**: polls `/ready` for up to 60 s. If Loki never becomes ready, it prints the last 20 log lines and exits 1.
- **Rule check**: polls `/prometheus/api/v1/rules` for up to 30 s, until the response contains the group `BackendErrorLogs` and `"health":"ok"`. On failure it prints the raw response and filtered container logs, then exits 1.
- **Cleanup trap**: an `EXIT` trap runs `docker rm -f` on the container, including after failures.

## Relationships
No graph neighbors. It is a standalone script. By its own paths, it reads the compose file at the repo root and the Loki config and rules files in its own directory. It `cd`s to the repo root first, so it can be run from any directory.

## Notes
- The container is started without `--rm`, so a container that dies at startup can still be inspected with `docker logs` before the trap removes it.
- The `fake` directory in the rules mount path is Loki's default tenant ID when auth is disabled.
- The pass condition is a string match on the JSON: `"name":"BackendErrorLogs"` followed by `"health":"ok"`. Renaming the rule group in the rules file means updating this script.
- The test takes about 15 s or more, because Loki's ring needs that long to settle before `/ready` succeeds.
