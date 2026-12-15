---
source: docker/observability/gatus.dev.config.yaml
source_sha256: 543710350ff5bb9017775384c7760380cfa4fba42ebbd836dcedd0cc5c4ebc3e
context_sha256: b31afc3693559a3717bac8f9d75088584486962cec0e53b3cc966a04d3cab5c1
generated_at: 2026-12-14T09:39:57.024683+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/gatus.dev.config.yaml

## Purpose
Gatus configuration for the local Docker stack. It stands in for the off-host heartbeat service that production runs on another machine, so the whole alert chain (Alertmanager heartbeat → Gatus → email) can be drilled locally. It differs from production only in where it mails (mailpit) and how fast it reacts. The production example's `/livez` and TLS checks are omitted.

## Key elements
- `storage: memory`: results are not persisted.
- `alerting.email`: sends from `gatus@example.test` to `ops@example.test` via SMTP host `mailpit:1025`. TLS verification is skipped (`client.insecure: true`) so a STARTTLS offer never blocks delivery.
- `default-alert`: enabled, `failure-threshold: 1`, `send-on-resolved: true`.
- `external-endpoints` → `alertmanager-heartbeat` (group `dev`): authenticated with `token: 'dev-heartbeat-token'`. Alertmanager's `Watchdog` pings it every minute. If no ping arrives within `heartbeat.interval: 3m`, it is marked unhealthy and an email alert fires.
- `endpoints` → `alertmanager-healthy` (group `dev`): polls `http://alertmanager:9093/-/healthy` every 30s and expects `[STATUS] == 200`. Alerts by email.

## Relationships
- `alertmanager.config.template.yaml` is the Alertmanager side of the heartbeat. Its Watchdog route pings this file's external endpoint. The comments say the dev default of `ALERT_HEARTBEAT_URL` points there, so the token and endpoint here must match that URL.
- The config also polls the `alertmanager` service directly at `alertmanager:9093`.
- It refers to the `mailpit` service as the mail sink (web UI at `http://localhost:8025`).

## Notes
- **Drill:** stop `alertmanager`. The `alertmanager-healthy` mail arrives almost immediately. The heartbeat mail follows in about 3 minutes.
- The plain `endpoints` entry is needed because Gatus refuses to start with no plain endpoint. It also serves as the faster second signal in the drill.
- `dev-heartbeat-token` and the `example.test` addresses are dev-only placeholders.
