---
source: docker/observability/alertmanager.config.template.yaml
source_sha256: 4d374f6f20ae6e64fc089b8f74be282a541885e31c201270e8c99f17de15c0d1
context_sha256: 28515631f82a6df66ef3dec8a1af4f494eddb07ea9209490c76ade2a17fc90bd
generated_at: 2026-12-14T06:53:15.227537+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/alertmanager.config.template.yaml

## Purpose
A template for the Alertmanager configuration. `alertmanager-render.sh` renders it when the container starts. Alertmanager reads no environment variables, and the email to/from/smarthost settings have no `_file` form, so the values are filled in before the daemon starts. Every client gets the same routing.

## Key elements
- **Markers**
  - `@NAME@` is replaced by the knob's value.
  - `# BEGIN x` … `# END x` lines are deleted when knob group `x` is empty.
  - Groups can nest, for example `ntfy` inside `webhook-configs`. Each range is deleted on its own.
  - A few values appear as bare `ALERT_SMTP_REQUIRE_TLS` and `ALERT_TELEGRAM_CHAT_ID` tokens, with no `@` delimiters. The file doesn't show how these are substituted.
- **`route`**
  - Groups by `alertname`, with `group_wait` 30s, `group_interval` 5m and `repeat_interval` 12h.
  - The default receiver is `@RECEIVER_DEFAULT@`.
  - Sub-routes:
    - `Watchdog` goes to `@RECEIVER_WATCHDOG@` with 0s wait and a 1m repeat. It is the heartbeat, and silence on the far end means the stack is dead.
    - `AlertmanagerNotificationsFailing` with `integration="email"` goes to `@RECEIVER_NOTIFY_FAILING@`, which is the webhook.
    - `AlertmanagerNotificationsFailing` for any other integration goes to `@RECEIVER_DEFAULT@`, which is email.
    - `severity="critical"` goes to `@RECEIVER_CRITICAL@`.
- **Receivers.** All of them are always defined, and an emptied receiver notifies no one.
  - `null` is the sink for routes whose knob is empty.
  - `email` sends through the SMTP settings. The `smtp-auth` group adds a username and an `auth_password_file`.
  - `critical` fans out to every channel that is enabled: email, webhook, ntfy, Telegram and Pushover.
    - ntfy sets `send_resolved: false`, with optional Bearer auth.
    - Pushover sends priority 2 when the alert is firing and 0 on resolution. It retries every 5m and expires after 1h.
  - `webhook` posts to `webhook-url`.
  - `heartbeat` posts to `heartbeat-url`, with optional Bearer auth.
- **`inhibit_rules`**
  - A database `DependencyUnavailable` mutes `HighErrorRate`, `HighP95Latency` and `UnhandledRejections`.
  - A queue `DependencyUnavailable` mutes `QueueJobsParked` and `WebhookRetriesStalled`.
  - `ApiDown` mutes `ApiRestarting`.

## Relationships
- The `Watchdog`, `AlertmanagerNotificationsFailing`, `DependencyUnavailable` and other alert names matched here come from alert rules. This file doesn't define them, and the graph neighbors don't show where they live. `prometheus.config.yaml` is the likely place to look.
- The remaining neighbors (`compose.production.yaml`, `gatus.dev.config.yaml`, `loki.config.yaml`, `ci.yml`) have no interaction visible in this file.

## Notes
- A broken channel reports through a different channel, never through itself. An alert sent to a broken receiver would be lost.
- The `AlertmanagerNotificationsFailing` rules are ordered. The email-specific one comes first so that it takes precedence.
- `AuditSinkFailing` is deliberately never an inhibit target, because a gap in the audit trail is real whatever the cause.
- The `critical` receiver is a single receiver with one group per channel, not one receiver per combination of channels.
- The ntfy URL gets `?template=alertmanager&priority=urgent` added by the render step. Because the priority is in the URL, a resolution would also buzz, which is why `send_resolved` is false.
- Further docs are at `docs/operate/prometheus.md#alert-routing`.
