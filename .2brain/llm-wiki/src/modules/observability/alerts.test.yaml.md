---
source: src/modules/observability/alerts.test.yaml
source_sha256: 86216b90623993200232867d8f4d80c2e1e7975ca30415da6775aa30d51c2cdc
context_sha256: d8d516e637ed8aeb0dd3aa1b5380ca205d1b53dcc005cc25b080b0d41531d078
generated_at: 2026-12-14T12:07:59.333545+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/alerts.test.yaml

## Purpose
Promtool-style unit tests for the alert rules in `src/modules/observability/alerts.yaml`. The file holds test cases only. Per its header comment, `npm run regenerate` joins it into a generated Prometheus alert-rules test file. The `rule_files` setting and the interval belong to that generated root file.

## Key elements
- `tests` – the list of test cases. It currently has one case.
- `interval: 1m` – the evaluation step for the case's input series.
- `input_series` – defines `security_events_total{event="security.metrics_token.invalid"}` with values `0 0 1 1 1 1`. The counter goes from 0 to 1 at the third sample.
- `alert_rule_test` – evaluates at `eval_time: 5m` and expects the `MetricsTokenGuessed` alert to be firing.
- `exp_alerts` – expects exactly one alert:
  - Label: `severity: warning`.
  - Summary: "The metrics endpoint received a wrong bearer token".
  - Description: "security.metrics_token.invalid fired in the last 15 minutes. If it is your own scraper, its token is stale."

## Relationships
- Tests the `MetricsTokenGuessed` rule in `src/modules/observability/alerts.yaml`. The expected labels and annotations must match that rule's output.

## Notes
- Do not add `rule_files` or a global evaluation interval here. The root file owns them. The `interval: 1m` in this file is set per test case.
- If you change the rule's severity, summary or description in `alerts.yaml`, update the expectations here too. Then re-run `npm run regenerate` so the generated file picks up the change.
