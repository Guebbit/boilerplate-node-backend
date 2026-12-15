---
source: docker/observability/loki.app.rules.yaml
source_sha256: 6bdbc46faa42d34e57fef561a7d277da33f505b614b402d0bc6b3404113889a7
context_sha256: e0bba4a2949ea4db9731e3ec4afb8f158900f4ab9868a495a80964f919cb577d
generated_at: 2026-12-14T09:40:27.027184+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/loki.app.rules.yaml

## Purpose
A Loki ruler rule file that raises a warning when any backend process logs too many error lines. It covers the API, the workers and the cron container with a single alert. The logs come from Alloy, which ships container logs under the compose profile `logs`, or `observability` locally.

## Key elements
- **Group `app-errors`**: the only rule group in the file.
- **Alert `BackendErrorLogs`**: the only rule.
  - Expression: `sum by (service) (count_over_time({level="error", service=~".+"} [15m])) > 5`. It counts error lines per `service` over a 15-minute window.
  - `for: 0m`: it fires as soon as the threshold is exceeded.
  - Label `severity: warning`: Alertmanager routes on this label.
  - Annotations: `summary` gives the service name and the error-line count. `description` gives a LogQL query for reading the lines and says that errored lines carry `code.filepath` and `code.lineno`.
- **Selector labels**: `level` and `service` come from the app's own JSON log line, as set by `alloy.logs.config.alloy`. `service` is the logger's `service.name`, and each process writes its own. `service=~".+"` excludes JSON lines that have a `level` but no `service`.

## Relationships
- `docker/observability/loki.config.yaml`: Loki's ruler evaluates this file and sends firing alerts to the Alertmanager that this config names.
- `compose.production.yaml`: not referenced in the file's content, but it is a listed graph neighbor. The header comment ties the logs to the compose profiles `logs` and `observability`.
- Alerts are routed by severity, so they reach the same receivers as the other warnings.

## Notes
- Threshold: more than 5 lines in 15 minutes, per service. A failing request writes two error lines (the failure and the request log's 5xx line), so 6 lines is about three failures. One stray bug stays quiet, while a repeating one alerts. The comments say to tune the threshold to your traffic.
- The alert depends on the labels set by `alloy.logs.config.alloy`. If that config stops setting `level` or `service`, the alert stops matching.
- Format reference: https://grafana.com/docs/loki/latest/alert/
