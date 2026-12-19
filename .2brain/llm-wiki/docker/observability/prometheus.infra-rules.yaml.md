---
source: docker/observability/prometheus.infra-rules.yaml
source_sha256: b1f4da2a5a80c38e3c2523872f455fc59f9bade958c976a594399b42d67ccffc
context_sha256: d019d7c2f28d9954439be9c9002b86f67a9ff753df578c11e7956f76ff4f426e
generated_at: 2026-12-19T04:20:49.557871+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.infra-rules.yaml

## Purpose
Prometheus alerting rules about the alerting pipeline itself and the host it runs on. They use only the metrics of Prometheus, Alertmanager and node_exporter, never the app's metrics. They therefore load on every tier, with or without the app rules. Both compose files mount the file. Alert routing is documented in `docs/operate/prometheus.md#alert-routing`.

## Key elements
**Group `alerting.rules`**
- `Watchdog`: `vector(1)`, so it always fires, with severity `none`. Alertmanager pushes it to `ALERT_HEARTBEAT_URL` every minute. The external heartbeat service raises the alarm when the pings stop. This is how a dead host, Prometheus, Alertmanager or network gets noticed.
- `AlertmanagerNotificationsFailing`: fires, with severity `warning`, when `increase(alertmanager_notifications_failed_total[15m]) > 0`, summed by `integration`. It has `for: 0m`. The Watchdog cannot catch this case because its path uses a different receiver.
- `PrometheusRuleEvaluationFailures`: fires, with severity `warning`, when `increase(prometheus_rule_evaluation_failures_total[15m]) > 0`, summed by `rule_group`. It has `for: 0m`. It catches runtime evaluation errors that the static `promtool check rules` in CI cannot see.

**Group `host.rules`**
- `DiskAlmostFull`: severity `warning`, `for: 30m`. One expression covers two conditions: under 10% available space, or `predict_linear` over the last 6h projecting the space to run out within 24h. It excludes the `tmpfs`, `ramfs`, `squashfs` and `overlay` filesystem types.

## Relationships
- `prometheus.infra-rules.test.yaml` is the companion unit-test file for these rules.
- `prometheus.production.config.yaml` is the Prometheus config that loads this rules file. The file's header says both compose files mount it.

## Notes
- `Watchdog` is meant to fire all the time. Don't treat it as noise or silence it.
- `AlertmanagerNotificationsFailing` is routed to the other channel (a failing email goes to the webhook, a failing webhook goes to email), so it is never sent to the broken receiver. The routing itself is defined outside this file.
- `DiskAlmostFull` uses `or` between its two conditions on purpose, so a single alert covers both and they never double-alarm. The `for: 30m` lets compactions or backups that borrow space pass without alerting.
