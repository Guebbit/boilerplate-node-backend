---
source: docker/observability/prometheus.infra-rules.yaml
source_sha256: b1f4da2a5a80c38e3c2523872f455fc59f9bade958c976a594399b42d67ccffc
context_sha256: 8ab607b59f7f1bf48eb98645a816b979da742bdc93c2516da2bab629bcd4ba58
generated_at: 2026-12-14T06:54:26.474222+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.infra-rules.yaml

## Purpose
Prometheus alert rules about the alerting pipeline itself and the host it runs on. They use only Prometheus's, Alertmanager's and node_exporter's own metrics, never the app's. Because of that they load on every tier, with or without the app rules. Both compose files mount the file. Routing for these alerts is documented in `docs/operate/prometheus.md#alert-routing`.

## Key elements
**Group `alerting.rules`**
- `Watchdog`: `expr: vector(1)`, severity `none`. It always fires on purpose. Alertmanager pushes it to `ALERT_HEARTBEAT_URL` every minute, and the service on the other end raises the alarm when the pings stop. This is the only way to notice that the host, Prometheus, Alertmanager or the network is dead.
- `AlertmanagerNotificationsFailing`: fires when `increase(alertmanager_notifications_failed_total[15m]) > 0`, summed by `integration`. Severity is `warning` and `for: 0m`. The Watchdog can't see this failure because its path is a different receiver.
- `PrometheusRuleEvaluationFailures`: fires when `increase(prometheus_rule_evaluation_failures_total[15m]) > 0`, summed by `rule_group`. Severity is `warning` and `for: 0m`. It catches rules that error at runtime, which static checks miss.

**Group `host.rules`**
- `DiskAlmostFull`: one rule with two conditions joined by `or`.
  - Under 10% of `node_filesystem_avail_bytes` is free.
  - `predict_linear` over the last 6 hours says the space runs out within 24 hours.
  - Both conditions exclude `tmpfs|ramfs|squashfs|overlay` filesystems.
  - It uses `for: 30m` and severity `warning`.

## Relationships
- `prometheus.infra-rules.test.yaml` is the companion rule-unit-test file for these rules.
- `prometheus.production.config.yaml` is the Prometheus config. It is presumably where this rule file is loaded in production.
- `docs/operate/first-deploy-monitoring.md` and `docs/operate/gatus.md` are operations docs linked in the graph. The Watchdog heartbeat goes to an external service via `ALERT_HEARTBEAT_URL`. This file does not say what that service is.

## Notes
- `AlertmanagerNotificationsFailing` is routed to the other channel (see `alertmanager.config.template.yaml`). A failing email goes to the webhook, and a failing webhook goes to email, so it is never sent to the broken receiver.
- `promtool check rules` in CI only validates rules statically. `PrometheusRuleEvaluationFailures` covers runtime failures such as a bad join or a series that changed shape.
- `DiskAlmostFull` has a single rule so the percentage and trend conditions never double-alarm. The trend catches runaway logs or a growing upload folder days before the percentage does. `for: 30m` rides out transient space use, such as compaction or backups.
- `Watchdog` has `severity: none`. It is meant to be firing permanently, so don't treat it as a bug.
