---
source: docker/observability/prometheus.infra-rules.yaml
source_sha256: b1f4da2a5a80c38e3c2523872f455fc59f9bade958c976a594399b42d67ccffc
context_sha256: 4b5b467e64eaa8497c253c331cc50cba3bdf5a550db8264593ef31accefad631
generated_at: 2026-12-24T23:15:08.874646+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.infra-rules.yaml

## Purpose
Prometheus alerting rules about the alerting pipeline itself and the host it runs on. They use only Prometheus, Alertmanager and node_exporter metrics, never the app's, so they load on every tier whether or not the app rules are loaded. Both compose files mount the file. Alert routing is documented in `docs/operate/prometheus.md#alert-routing`.

## Key elements
**Group `alerting.rules`**
- `Watchdog`: `expr: vector(1)`, severity `none`. It always fires on purpose. Alertmanager pushes it to `ALERT_HEARTBEAT_URL` every minute. The external heartbeat service raises the alarm when the pings stop. This is the only way to detect a dead host, Prometheus, Alertmanager or network.
- `AlertmanagerNotificationsFailing`: fires when `increase(alertmanager_notifications_failed_total[15m]) > 0`, summed by `integration`. Severity `warning`, `for: 0m`.
- `PrometheusRuleEvaluationFailures`: fires when `increase(prometheus_rule_evaluation_failures_total[15m]) > 0`, summed by `rule_group`. Severity `warning`, `for: 0m`. It catches runtime rule failures that the static `promtool check rules` in CI cannot see.

**Group `host.rules`**
- `DiskAlmostFull`: a single rule with two conditions joined by `or`. Either free space is under 10 %, or `predict_linear` over the last 6h projects available bytes below 0 within 24h. It excludes `tmpfs`, `ramfs`, `squashfs` and `overlay` filesystems. Severity `warning`, `for: 30m`.

## Relationships
- `prometheus.config.yaml` and `prometheus.production.config.yaml` are the Prometheus configs that load rule files. This file is mounted by both compose files, so it is loaded regardless of tier.
- `prometheus.infra-rules.test.yaml` is the companion rule test file for these alerts.

## Notes
- `Watchdog` is meant to fire permanently. Do not treat it as noise or silence it.
- `AlertmanagerNotificationsFailing` is routed to the other channel (per the header comment, via `alertmanager.config.template.yaml`). A failing email goes to the webhook, and a failing webhook goes to email, so the alert never goes to the broken receiver.
- `Watchdog` cannot detect a failed send, because its path uses a different receiver. That gap is why `AlertmanagerNotificationsFailing` exists.
- `DiskAlmostFull` combines the percentage and trend checks in one rule so the two never double-alarm. `for: 30m` rides out transient space use such as compaction or backups.
