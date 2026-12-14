---
source: docker/observability/prometheus.infra-rules.test.yaml
generated_at: 2026-12-14T06:54:19.030450+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.infra-rules.test.yaml

## Purpose
Unit tests for the alert rules in `prometheus.infra-rules.yaml`, run with `promtool test rules`. The header says CI runs it in the `alert-rules` job of `github/workflows/ci.yml`. Each alert has one firing case. The two alerts that read a counter also have a quiet case.

Run locally: `promtool test rules docker/observability/prometheus.infra-rules.test.yaml`

## Key elements
- **Setup:** `rule_files` loads `prometheus.infra-rules.yaml`, and `evaluation_interval` is `1m`. Every test uses `interval: 1m`.
- **Watchdog:** no input series. At 1m it expects an alert with `severity: none` and the summary "Alerting pipeline heartbeat".
- **AlertmanagerNotificationsFailing:**
  - Firing case: the `alertmanager_notifications_failed_total{integration="email"}` counter rises from 0 to 5. At 6m it expects a `warning` alert labelled `integration: email`.
  - Quiet case: the counter stays at 0 for 20 minutes. At 15m it expects no alerts.
- **PrometheusRuleEvaluationFailures:**
  - Firing case: the `prometheus_rule_evaluation_failures_total` counter rises, with a `rule_group` label naming a rule file path and group (`...alerts.yml;api.rules`). At 6m it expects a `warning` alert carrying that `rule_group` label. Its summary and description include the group name.
  - Quiet case: the counter stays at 0. At 15m it expects no alerts.
- **DiskAlmostFull** (`node_filesystem_avail_bytes` and `node_filesystem_size_bytes`, evaluated at 2h):
  - Low free space: `/` on ext4 has 5 % free, so it fires.
  - Trend: `/data` has 70 % free but loses 100 MB per minute, so it fires on the predicted fill within 24 hours.
  - Quiet: `/` at 50 % steady, plus a `/run` tmpfs with 0 bytes available, gives no alerts.

## Relationships
Tests `prometheus.infra-rules.yaml` and depends on its alert names, labels, and annotation text. The `exp_annotations` are matched against the rule file's annotations, so editing the rule text or labels requires updating them here.

## Notes
- The comments say to feed samples every minute. A sample older than five minutes is stale, and `for` needs the series present throughout.
- The `/run` tmpfs case shows the rule leaves out tmpfs mounts, since a full one produces no alert. The rule file defines the exact filter.
- Firing cases supply `job`, `instance`, `mountpoint`, and `fstype` labels, and the expected alerts carry them.
