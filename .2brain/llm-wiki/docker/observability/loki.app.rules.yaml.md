---
source: docker/observability/loki.app.rules.yaml
source_sha256: 6bdbc46faa42d34e57fef561a7d277da33f505b614b402d0bc6b3404113889a7
context_sha256: 172f01982bd06201d6fe089e2149b70f0b282366c0b94eeeb47cac5d9953f8b1
generated_at: 2026-12-24T23:14:29.439014+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/loki.app.rules.yaml

## Purpose
Loki ruler rule file that raises a warning when any backend process logs too many error lines. It covers the API, the workers and the cron container with one alert, based on the JSON log labels that Alloy attaches to shipped container logs. It applies when the `logs` compose profile (or `observability` locally) is running.

## Key elements
- **Group `app-errors`**: the only rule group in the file.
- **Alert `BackendErrorLogs`**: its expression is `sum by (service) (count_over_time({level="error", service=~".+"} [15m])) > 5`. It fires per `service` when more than 5 error lines appear in 15 minutes.
- **Selector `service=~".+"`**: excludes JSON lines that have a `level` but no `service`.
- **`for: 0m`**: the alert fires as soon as the condition is true, with no pending period.
- **Label `severity: warning`**: the routing key.
- **Annotations**: the `summary` includes the service name and the line count (`$value`). The `description` gives a LogQL query for reading the lines and mentions that error lines carry `code.filepath` and `code.lineno`.

## Relationships
- `loki.config.yaml` names the Alertmanager that Loki's ruler sends fired alerts to. This file supplies the rules the ruler evaluates.
- Alertmanager routes by severity, so these alerts reach the same receivers as the other warnings.

## Notes
- The `level` and `service` labels are set by Alloy from the app's own JSON log line.
- A failing request writes two error lines: the failure itself and the request log's 5xx line. The threshold of 6 lines is therefore about three failures in 15 minutes. A single stray bug stays quiet, and a repeating one alerts.
- The threshold is meant to be tuned to your traffic.
- The `service` label is the logger's `service.name`, and each process writes its own name.
