---
source: docker/observability/loki.app.rules.yaml
source_sha256: 6bdbc46faa42d34e57fef561a7d277da33f505b614b402d0bc6b3404113889a7
context_sha256: 172f01982bd06201d6fe089e2149b70f0b282366c0b94eeeb47cac5d9953f8b1
generated_at: 2026-12-24T23:25:18.506088+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/loki.app.rules.yaml

## Purpose
Loki ruler alert rules for backend error logs. It defines one alert that fires when any backend service writes too many `error`-level log lines in a short window. The lines come from container logs shipped by Alloy (compose profile `logs`, or `observability` locally).

## Key elements
- **Group `app-errors`**: the only rule group.
- **Alert `BackendErrorLogs`**:
  - `expr`: `sum by (service) (count_over_time({level="error", service=~".+"} [15m])) > 5`. This counts error lines per service over 15 minutes.
  - `for: 0m`: fires as soon as the threshold is crossed.
  - `labels.severity: warning`: the label Alertmanager routes on.
  - `annotations`: the summary names the service and the line count. The description gives a LogQL query to read the lines, and notes that error lines carry `code.filepath` and `code.lineno`.

## Relationships
- `loki.config.yaml` configures Loki's ruler and names the Alertmanager that receives what this file fires. This file's header comment says routing is by severity, so the alert reaches the same receivers as the other warnings.

## Notes
- The `level` and `service` labels are set upstream from the app's own JSON log line, according to the header comment. `service` is the logger's name, and the API, the workers and the cron container each write their own.
- `service=~".+"` excludes other JSON log lines that have a `level` but no `service`.
- The threshold is more than 5 lines in 15 minutes, per service. A failing request logs two error lines (the failure and the 5xx request log), so 6 lines is about three failures. The comments say to tune this to your traffic.
- The rule only covers lines labelled `level="error"`. It does not cover other levels.
