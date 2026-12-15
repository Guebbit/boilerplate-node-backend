---
source: docker/observability/prometheus.infra-rules.yaml
source_sha256: b1f4da2a5a80c38e3c2523872f455fc59f9bade958c976a594399b42d67ccffc
context_sha256: 89bf4492b16ff8ec5822096fe07f5ce70547fc7a79c19d2d3f0db07add6768cd
generated_at: 2026-12-14T09:42:49.740702+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/prometheus.infra-rules.yaml

## Purpose
Prometheus alerting rules about the alerting pipeline itself and the host it runs on. They use only Prometheus's, Alertmanager's and node_exporter's own metrics, never the app's, so they load on every tier, with or without the app rules. The file is mounted by both compose files. Alert routing is documented in `docs/operate/prometheus.md#alert-routing`.

## Key elements
**Group `alerting.rules`**
- `Watchdog`: `expr: vector(1)`, severity `none`. It is always firing on purpose. Alertmanager pushes it to `ALERT_HEARTBEAT_URL` every minute, and the service on the other end raises the alarm when the pings stop. This is how a dead host, Prometheus, Alertmanager or network gets noticed, since a dead pipeline cannot report itself.
- `AlertmanagerNotificationsFailing`: fires when `increase(alertmanager_notifications_failed_total[15m]) > 0`, summed by `integration`. Severity `warning`, `for: 0m`. The Watchdog cannot see this failure because its path is a different receiver.
- `PrometheusRuleEvaluationFailures`: fires when `increase(prometheus_rule_evaluation_failures_total[15m]) > 0`, summed by `rule_group`. Severity `warning`, `for: 0m`. It catches runtime failures such as a bad join or a series that changed shape, which `promtool check rules` in CI cannot see because it only reads rules statically.

**Group `host.rules`**
- `DiskAlmostFull`: a single rule with two conditions OR'd together, so they never double-alarm. Severity `warning`, `for: 30m`.
  - Less than 10% of the filesystem is available.
  - `predict_linear` over the last 6h projects available bytes below 0 within 24h.
  - Both conditions exclude the filesystem types `tmpfs|ramfs|squashfs|overlay`.

## Relationships
- `prometheus.config.yaml`: the Prometheus config, which is expected to load this rule file. The file itself does not show the wiring. Its header says both compose files mount it.
- `prometheus.infra-rules.test.yaml`: the companion test file for these rules.

## Notes
- `Watchdog` is meant to fire permanently. Silencing or inhibiting it defeats dead-pipeline detection.
- The file's comments say `AlertmanagerNotificationsFailing` is routed to the other channel from the failing one (per `alertmanager.config.template.yaml`): a failing email goes to the webhook, and a failing webhook goes to email.
- The `DiskAlmostFull` trend condition catches runaway logs or growing upload folders days before the percentage threshold does. The 30-minute `for` absorbs temporary space use from compactions or backups.
- The 15-minute `increase()` window means the two failure alerts can stay active for up to 15 minutes after the last failure.
