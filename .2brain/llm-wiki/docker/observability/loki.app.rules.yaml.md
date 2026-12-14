---
source: docker/observability/loki.app.rules.yaml
source_sha256: 6bdbc46faa42d34e57fef561a7d277da33f505b614b402d0bc6b3404113889a7
context_sha256: 50e004d3a2aa6f358be34a277333c4f4fa9a161e7418f2d6770ea74ecceaa6f9
generated_at: 2026-12-14T06:53:50.903388+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/loki.app.rules.yaml

## Purpose
A Loki ruler rule file that alerts when any backend process logs too many error lines. It covers the API, the workers and the cron container with a single rule. It works from the container logs Alloy ships (compose profile `logs`, or `observability` locally).

## Key elements
- **Group `app-errors`**: the only rule group.
- **Alert `BackendErrorLogs`**: fires when more than 5 lines match `{level="error", service=~".+"}` within 15 minutes, summed per `service`. The expression is `sum by (service) (count_over_time(... [15m])) > 5`.
- **`service=~".+"`**: excludes other JSON lines that have a `level` but no `service`.
- **`for: 0m`**: fires as soon as the threshold is exceeded.
- **Labels**: `severity: warning`.
- **Annotations**: `summary` gives the service name and the count (`$value`). `description` gives a LogQL query to read the lines, and notes that error lines carry `code.filepath` and `code.lineno`.

## Relationships
- **`loki.config.yaml`**: Loki's ruler evaluates this file and sends firing alerts to the Alertmanager that `loki.config.yaml` names. Routing is by severity, so these warnings reach the same receivers as other warnings.
- **`github/workflows/ci.yml`**: it is a graph neighbor, but this file doesn't show any interaction with it.

## Notes
- The `level` and `service` labels are set by `alloy.logs.config.alloy` (named in the file's comments) from the app's own JSON log line. The rule depends on them.
- The threshold of 5 in 15 minutes is meant to be tuned to your traffic. A failing request writes two error lines (the failure and the request log's 5xx line), so 6 lines is roughly three failures. A single stray bug stays quiet and a repeating one alerts.
- `service` is the logger's `service.name`. The API, the workers and the cron container each write their own name, so alerts are per process.
