---
source: docker/observability/alertmanager.config.template.yaml
source_sha256: 4d374f6f20ae6e64fc089b8f74be282a541885e31c201270e8c99f17de15c0d1
context_sha256: c5ae40fb97d784bf41147be3ccab72a4852658b535f62ab0f1fa4842a5541aec
generated_at: 2026-12-24T23:25:09.610326+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/alertmanager.config.template.yaml

## Purpose
A template for the Alertmanager configuration, rendered when the container starts. A template is needed because Alertmanager reads no environment variables, and the email `to`, `from` and `smarthost` settings have no `_file` form. The knob values are therefore filled in before the daemon starts. The routing is the same for every client.

## Key elements
- **Markers**
  - `@NAME@` is replaced by the knob's value.
  - `# BEGIN x` … `# END x` lines are deleted when knob group `x` is empty.
  - Groups can nest, for example `ntfy` inside `webhook-configs`. Each range is deleted on its own.
  - Two values are bare tokens, `ALERT_SMTP_REQUIRE_TLS` and `ALERT_TELEGRAM_CHAT_ID`. They have no `@`, so they are presumably substituted unquoted.
- **`global`**: `resolve_timeout: 5m`.
- **`route`**
  - Alerts are grouped by `alertname`, with `group_wait` 30s, `group_interval` 5m and `repeat_interval` 12h.
  - The default receiver is `@RECEIVER_DEFAULT@`.
  - Sub-routes:
    - `Watchdog` goes to `@RECEIVER_WATCHDOG@` with 0s wait, 30s interval and 1m repeat. It is an always-firing heartbeat, and silence on the far end means the stack is dead.
    - `AlertmanagerNotificationsFailing` with `integration="email"` goes to `@RECEIVER_NOTIFY_FAILING@`, which is the webhook.
    - Any other `AlertmanagerNotificationsFailing` goes to the default receiver (email).
    - `severity="critical"` goes to `@RECEIVER_CRITICAL@`.
  - A broken channel never reports through itself.
- **`receivers`**
  - `null` notifies no one. It is the sink for routes whose knob is empty.
  - `email` has an `email_configs` entry. SMTP auth is in the nested `smtp-auth` group, which uses `auth_password_file`.
  - `critical` combines every enabled channel:
    - email
    - `webhook_configs`, with a `webhook` item and an `ntfy` item. The `ntfy` item has `send_resolved: false` and optional Bearer auth through `ntfy-auth`.
    - `telegram_configs`
    - `pushover_configs`, with priority 2 when firing and 0 when resolved, `retry` 5m and `expire` 1h.
  - `webhook` posts to the webhook URL.
  - `heartbeat` posts to `heartbeat-url`, with optional Bearer auth through `heartbeat-auth`.
- **`inhibit_rules`**
  - `DependencyUnavailable` with `dependency="database"` mutes `HighErrorRate`, `HighP95Latency` and `UnhandledRejections`.
  - `DependencyUnavailable` with `dependency="queue"` mutes `QueueJobsParked` and `WebhookRetriesStalled`.
  - `ApiDown` mutes `ApiRestarting`.
  - `AuditSinkFailing` is deliberately never a target.

## Relationships
- The `gatus.dev.config.yaml` and `loki.config.yaml` neighbors are other files in `docker/observability`. This file doesn't reference them directly.
- Secrets are read at runtime from files under `@SECRETS_DIR@`: `smtp-password`, `webhook-url`, `ntfy-url`, `ntfy-token`, `telegram-bot-token`, `pushover-user-key`, `pushover-token`, `heartbeat-url` and `heartbeat-token`.
- The alert names used in the routes and inhibit rules (`Watchdog`, `AlertmanagerNotificationsFailing`, `DependencyUnavailable`, and others) must match the alert rules defined elsewhere. Those rules are not part of this file.

## Notes
- Every receiver is always defined. A receiver whose groups are all deleted is left empty and notifies no one.
- The `webhook` and `ntfy` items are two entries of one list, not two keys. A second `webhook_configs` key would be a duplicate.
- ntfy uses `send_resolved: false` because the priority is part of the URL, so a resolution would also buzz the phone. The other channels carry resolutions.
- The render step adds `?template=alertmanager&priority=urgent` to the ntfy URL.
- No `equal` labels are set on the inhibit rules, because the file says there is one app.
