---
source: docker/observability/prometheus.infra-rules.test.yaml
source_sha256: 1e9a0fc9f5f848d9a5327f9f435bb14c0d73b36034eae42d97f25dfab132cccf
context_sha256: db83a7a1427fa91acece8c0142daddb529caadafd3a1af3ab82ea7f5346b7d30
generated_at: 2026-12-14T09:42:36.941238+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.infra-rules.test.yaml

## Purpose
Unit tests for the alert rules in `prometheus.infra-rules.yaml`, executed with `promtool test rules`. The header comment says CI runs it in the `alert-rules` job of `github/workflows/ci.yml`. It has one firing case per alert, plus a quiet (no alert) case for the alerts that read a counter or filesystem metrics.

## Key elements
- **Config**: `rule_files` points at `prometheus.infra-rules.yaml`, and `evaluation_interval` is `1m`. Every test uses `interval: 1m`.
- **Watchdog**: with no input series, at 1m it fires with `severity: none` and the summary "Alerting pipeline heartbeat".
- **AlertmanagerNotificationsFailing**:
  - Firing: `alertmanager_notifications_failed_total{integration="email"}` goes `0 0 0 1 2 3 4 5 5 5`. At 6m it expects `severity: warning` and `integration: email`.
  - Quiet: a flat `0x20` series yields no alerts at 15m.
- **PrometheusRuleEvaluationFailures**:
  - Firing: `prometheus_rule_evaluation_failures_total` for an `api.rules` rule group uses the same rising series. At 6m it expects `severity: warning` and a `rule_group` label.
  - Quiet: a flat `0x20` series yields no alerts at 15m.
- **DiskAlmostFull**: uses `node_filesystem_avail_bytes` and `node_filesystem_size_bytes`, evaluated at 2h over `x120` series.
  - Low free space: `/` on ext4 with 5 GB free of 100 GB (5 %).
  - Trend: `/data` has 70 % free but shrinks by 100 MB per minute (`70000000000-100000000x120`).
  - Quiet: `/` at 50 % free and steady, plus a `/run` tmpfs that is 0 bytes free by design. Neither alerts.

## Relationships
- Tests the alert definitions in `prometheus.infra-rules.yaml`, which it loads through `rule_files`. Alert names, labels (such as `severity`) and the summary and description annotation text must match that file exactly. Changing a rule's expression, labels or annotations there means updating the expectations here.

## Notes
- The disk cases feed samples every minute. A sample older than five minutes is stale, and `for` needs the series present throughout.
- The annotation text is asserted verbatim. The `DiskAlmostFull` description reads "under 10 % free, or will be full within 24 hours at the rate of the last 6 hours". The tests imply the alert excludes the full tmpfs `/run`, but the exact filter is in the rules file.
- The tests show `DiskAlmostFull` carries the labels `job`, `instance`, `mountpoint` and `fstype` from the input series.
- Run locally with `promtool test rules docker/observability/prometheus.infra-rules.test.yaml`.
