---
source: docker/observability/prometheus.infra-rules.test.yaml
generated_at: 2026-12-19T04:20:38.222972+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.infra-rules.test.yaml

## Purpose
Unit tests for the alert rules in `prometheus.infra-rules.yaml`, run with `promtool test rules`. The header says CI runs it in the `alert-rules` job of the `ci.yml` workflow. There is one firing case per alert, plus a quiet (no-alert) case for the two alerts that read a counter.

Run locally: `promtool test rules docker/observability/prometheus.infra-rules.test.yaml`

## Key elements
- **Setup**: `rule_files` points at `prometheus.infra-rules.yaml`. `evaluation_interval` is 1m, and every test uses `interval: 1m`.
- **Watchdog**: has empty `input_series`. At 1m it expects an always-firing alert with `severity: none` and the summary "Alerting pipeline heartbeat".
- **AlertmanagerNotificationsFailing**:
  - Firing: `alertmanager_notifications_failed_total{integration="email"}` rises from 0 to 5. At 6m, a `warning` alert with `integration: email` is expected.
  - Quiet: a flat 0 counter produces no alert at 15m.
- **PrometheusRuleEvaluationFailures**:
  - Firing: `prometheus_rule_evaluation_failures_total` for a sample `rule_group` value (an `alerts.yml;api.rules` path) rises from 0 to 5. At 6m, a `warning` alert carrying the `rule_group` label is expected.
  - Quiet: a flat 0 counter produces no alert at 15m.
- **DiskAlmostFull**: uses `node_filesystem_avail_bytes` and `node_filesystem_size_bytes` (job `node`, instance `node-exporter:9100`). All cases are evaluated at 2h.
  - Low free space: `/` has 5% free (5 GB of 100 GB) and fires.
  - Trend: `/data` has 70% free but shrinks by 100 MB per minute, and fires.
  - Quiet: `/` is at 50% and steady, and a `/run` tmpfs with 0 available bytes is expected not to alert.

## Relationships
Tests only `prometheus.infra-rules.yaml`, loaded through `rule_files`. The alert names, labels (`severity`, `integration`, `rule_group`, `mountpoint`, `fstype`) and annotation text asserted here must match that file's rules exactly. Changing a rule's thresholds, labels or annotations means updating these expectations.

## Notes
- Disk-alert inputs are supplied every minute. A sample older than five minutes is stale, and `for` needs the series present throughout.
- The `DiskAlmostFull` description text, "under 10 % free, or will be full within 24 hours at the rate of the last 6 hours", shows the rule's two conditions: a low-free-space threshold and a trend prediction. The tmpfs quiet case shows that the rule is not meant to fire on tmpfs.
