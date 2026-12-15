---
source: src/modules/audit-logs/alerts.test.yaml
source_sha256: 12e922f9ffdda5eecfbdf0cb7ded3c64e832322fd61f5fae308e10d973ec6f21
context_sha256: 467096027432cbd11d954d85cdfac951cd81bd1868a104f2006ce84415474c8d
generated_at: 2026-12-14T11:48:54.074409+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/alerts.test.yaml

## Purpose
Promtool-style unit test cases for the `AuditSinkFailing` alert rule defined in `src/modules/audit-logs/alerts.yaml`. The file holds cases only. `npm run regenerate` joins it into `docker/observability/prometheus.alert-rules.test.yaml`. That root file owns `rule_files` and the evaluation interval.

## Key elements
- **`tests` list**: one test case with `interval: 1m`.
- **`input_series`**: `audit_sink_failures_total` with values `0 0 1 1 1 1`. The counter goes from 0 to 1 at the third sample.
- **`alert_rule_test`**: evaluates at `eval_time: 5m` and expects `AuditSinkFailing` to fire with:
  - label `severity: critical`
  - summary: "Audit entries are not being persisted"
  - description: "audit_sink_failures_total increased in the last 5 minutes — GET /observability/audit is missing entries the log has."

## Relationships
- Tests the `AuditSinkFailing` rule in `src/modules/audit-logs/alerts.yaml`. The expected labels and annotations here have to match what that rule produces.

## Notes
- Don't add `rule_files` or a global evaluation interval here. The generated root file supplies them. The `interval: 1m` in this file is the per-test series interval.
- The description uses a `\u2014` escape for the em dash inside a double-quoted YAML string.
- If the rule's annotations or severity change in `src/modules/audit-logs/alerts.yaml`, update this file as well. The generated root test file is regenerated from it.
