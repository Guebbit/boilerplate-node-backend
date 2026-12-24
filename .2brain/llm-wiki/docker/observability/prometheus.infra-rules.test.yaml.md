---
source: docker/observability/prometheus.infra-rules.test.yaml
source_sha256: 1e9a0fc9f5f848d9a5327f9f435bb14c0d73b36034eae42d97f25dfab132cccf
context_sha256: db83a7a1427fa91acece8c0142daddb529caadafd3a1af3ab82ea7f5346b7d30
generated_at: 2026-12-24T23:14:57.226376+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.infra-rules.test.yaml

## Purpose
Unit tests for the alert rules in `prometheus.infra-rules.yaml`, run with `promtool test rules`. The header says CI runs it in the `alert-rules` job of the CI workflow (`ci.yml`). It has one firing case per alert, plus a quiet (no alert) case for the two alerts that read a counter.

## Key elements
- **Config**: `rule_files` points at `prometheus.infra-rules.yaml`. `evaluation_interval` is 1m, and every test uses `interval: 1m`.
- **Watchdog**: no input series. At 1m it expects an alert with `severity: none` and the summary "Alerting pipeline heartbeat".
- **AlertmanagerNotificationsFailing**:
  - Firing case: `alertmanager_notifications_failed_total{integration="email"}` climbs from 0 to 5 and is checked at 6m. It expects `severity: warning` and `integration: email`.
  - Quiet case: the counter stays at 0 for 20 samples and is checked at 15m. It expects no alerts.
- **PrometheusRuleEvaluationFailures**:
  - Firing case: `prometheus_rule_evaluation_failures_total` for an `api.rules` rule group (the `rule_group` label value is a rules-file path plus group name) climbs from 0 to 5 and is checked at 6m. It expects `severity: warning` and a `rule_group` label.
  - Quiet case: the counter stays at 0 and is checked at 15m. It expects no alerts.
- **DiskAlmostFull** (checked at 2h, using `node_filesystem_avail_bytes` and `node_filesystem_size_bytes` over 120 samples):
  - Low free space: `/` on ext4 has 5 GB free of 100 GB. It fires.
  - Trend: `/data` has 70 GB free, falling by 100 MB per minute. It fires through the predicted time-to-full path.
  - Quiet: `/` is 50% free and steady, and a full `/run` tmpfs is also present. It expects no alerts.
- Expected alerts include labels (`severity`, `job`, `instance`, `mountpoint`, `fstype`) and exact `summary` and `description` annotations.

## Relationships
- Tests `prometheus.infra-rules.yaml`. Alert names, labels and annotation text here must match what that file defines. A change to a rule's wording, labels or thresholds needs a matching update here.

## Notes
- A comment in the file says to feed disk series every minute. A sample older than five minutes is stale, and the alert's `for` clause needs the series present throughout.
- The `/run` tmpfs case is there to show that a filesystem that is full by design does not alert. This implies the rule excludes tmpfs.
- The description text for `DiskAlmostFull` mentions "under 10 % free" and "full within 24 hours at the rate of the last 6 hours".
- To run it locally: `promtool test rules docker/observability/prometheus.infra-rules.test.yaml`.
