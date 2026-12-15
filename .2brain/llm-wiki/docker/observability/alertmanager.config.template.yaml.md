---
source: docker/observability/alertmanager.config.template.yaml
source_sha256: 4d374f6f20ae6e64fc089b8f74be282a541885e31c201270e8c99f17de15c0d1
context_sha256: 68d3868e18fa71eb0c3b83ba254fa899c3594e42ac5bc5e370d8108b477cfd03
generated_at: 2026-12-14T09:39:46.350075+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/alertmanager.config.template.yaml

## Purpose

A template for Alertmanager's configuration, rendered at container start. Alertmanager reads no env vars, and its email `to`/`from`/`smarthost` have no `_file` form, so values are substituted before the daemon starts. The routing is the same for every client. Operator docs are referenced at `docs/operate/prometheus.md#alert-routing`.

## Key elements

- **Template markers**
  - `@NAME@` is replaced by the knob's value.
  - `# BEGIN x` .. `# END x` lines are deleted when knob group `x` is empty. Groups can nest (`ntfy` inside `webhook-configs`), and each range is deleted on its own.
  - A few values are bare placeholders without `@` (`ALERT_SMTP_REQUIRE_TLS`, `ALERT_TELEGRAM_CHAT_ID`).
- **`global`**: `resolve_timeout: 5m`.
- **`route`**: groups by `alertname` (`group_wait` 30s, `group_interval` 5m, `repeat_interval` 12h). The default receiver is `@RECEIVER_DEFAULT@`. Sub-routes, in order:
  - `Watchdog` goes to `@RECEIVER_WATCHDOG@` as a heartbeat, with `group_wait` 0s, `group_interval` 30s and `repeat_interval` 1m.
  - `AlertmanagerNotificationsFailing` with `integration="email"` goes to `@RECEIVER_NOTIFY_FAILING@`.
  - `AlertmanagerNotificationsFailing` for any other integration goes to `@RECEIVER_DEFAULT@`.
  - `severity="critical"` goes to `@RECEIVER_CRITICAL@`.
- **`receivers`** (all are always defined; an emptied receiver notifies no one):
  - `null`: a sink that notifies nobody.
  - `email`: `email_configs`, with an optional `smtp-auth` group (`auth_username`, plus `auth_password_file` at `smtp-password`).
  - `critical`: every enabled channel in one receiver. These are email, `webhook-configs` (`webhook` and `ntfy` as two list items, with optional `ntfy-auth` bearer token), `telegram` and `pushover`. Secrets are read from `@SECRETS_DIR@/*` files.
  - `webhook`: a single `url_file` (`webhook-url`).
  - `heartbeat`: `url_file` (`heartbeat-url`), with optional bearer auth from `heartbeat-token` (group `heartbeat-auth`).
- **`inhibit_rules`**:
  - `DependencyUnavailable` for the database mutes `HighErrorRate`, `HighP95Latency` and `UnhandledRejections`.
  - `DependencyUnavailable` for the queue mutes `QueueJobsParked` and `WebhookRetriesStalled`.
  - `ApiDown` mutes `ApiRestarting`.

## Relationships

The listed neighbors (`compose.production.yaml`, `gatus.dev.config.yaml`, `loki.config.yaml`, `github/workflows/ci.yml`) are not referenced in this file's content, so no direct interaction is visible here. The header only states that the file is rendered at container start.

## Notes

- A broken channel must report through a different channel, never itself. An alert sent to the broken receiver would be lost. This is why `AlertmanagerNotificationsFailing` has two routes: the first handles a failing email integration, the second covers any other integration, including the heartbeat webhook.
- The `ntfy` item relies on the render step appending `?template=alertmanager&priority=urgent` to its URL. It sets `send_resolved: false` because the urgent priority would make a resolution buzz too.
- `pushover` uses priority 2 while firing and 0 on resolution, so a resolution does not demand an acknowledgement. It retries every 5m and gives up after 1h.
- `AuditSinkFailing` is deliberately never an inhibit target, because a gap in the audit trail is real whatever the cause.
- The `email` block is duplicated in the `email` and `critical` receivers. A new channel in `critical` is added as one more group, not as a new receiver combination.
