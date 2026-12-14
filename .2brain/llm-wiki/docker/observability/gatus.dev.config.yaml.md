---
source: docker/observability/gatus.dev.config.yaml
source_sha256: 543710350ff5bb9017775384c7760380cfa4fba42ebbd836dcedd0cc5c4ebc3e
context_sha256: b31afc3693559a3717bac8f9d75088584486962cec0e53b3cc966a04d3cab5c1
generated_at: 2026-12-14T06:53:26.908179+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/gatus.dev.config.yaml

## Purpose
Gatus configuration for the local Docker stack. It stands in for the off-host heartbeat service that production runs on another machine, so the whole alert chain can be drilled locally. It differs from the production setup only in where it sends mail (mailpit) and how fast it reacts. The production example's `/livez` and TLS checks are omitted because there is nothing to watch for them locally.

## Key elements
- `storage: memory`: results are kept in memory only.
- `alerting.email`: sends from `gatus@example.test` to `ops@example.test` through SMTP host `mailpit:1025`.
  - `client.insecure: true` skips the certificate check, so a STARTTLS offer from mailpit's plain SMTP never blocks delivery.
  - `default-alert` is enabled with `failure-threshold: 1` and `send-on-resolved: true`.
- `external-endpoints` → `alertmanager-heartbeat` (group `dev`):
  - It is a push-style endpoint authenticated with `token: dev-heartbeat-token`.
  - `heartbeat.interval: 3m`. If no ping arrives within that time, the endpoint is marked unhealthy and the email alert fires.
  - Alertmanager's `Watchdog` alert pings it every minute. The file says this URL is the dev default of `ALERT_HEARTBEAT_URL`.
- `endpoints` → `alertmanager-healthy` (group `dev`):
  - It polls `http://alertmanager:9093/-/healthy` every 30s and expects `[STATUS] == 200`.
  - It sends an email alert on failure.
  - It exists because Gatus refuses to start with no plain endpoint. It also gives a second signal during the drill.

## Relationships
- `alertmanager.config.template.yaml`: this file monitors Alertmanager. The heartbeat endpoint receives the `Watchdog` pings that Alertmanager sends to `ALERT_HEARTBEAT_URL`, and the health endpoint polls Alertmanager at `alertmanager:9093`. The token and URL on the Alertmanager side must match this file's `token` for pings to be accepted. That wiring is not visible here.
- Mail goes to mailpit, whose web UI is at `http://localhost:8025`.

## Notes
- Drill: stop the `alertmanager` container. The `alertmanager-healthy` email arrives almost immediately, and the heartbeat-missing email follows within about 3 minutes.
- The token `dev-heartbeat-token` and the `example.test` addresses are dev-only values.
