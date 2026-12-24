---
source: docker/observability/alertmanager.config.template.yaml
source_sha256: 4d374f6f20ae6e64fc089b8f74be282a541885e31c201270e8c99f17de15c0d1
context_sha256: c5ae40fb97d784bf41147be3ccab72a4852658b535f62ab0f1fa4842a5541aec
generated_at: 2026-12-24T23:14:08.171721+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/alertmanager.config.template.yaml

## Purpose

Template for Alertmanager's routing config, rendered at container start. A template is needed because Alertmanager reads no env vars, and the email `to`/`from`/`smarthost` settings have no `_file` form. The knobs are therefore filled in before the daemon starts. The same routing applies to every client.

## Key elements

- **Markers**
  - `@NAME@` is replaced by the knob's value.
  - `# BEGIN x` … `# END x` lines are deleted when knob group `x` is empty. Groups can nest (`ntfy` inside `webhook-configs`), and each range is deleted on its own.
  - Bare `ALERT_SMTP_REQUIRE_TLS` and `ALERT_TELEGRAM_CHAT_ID` are placeholders without `@`, so they are substituted by some other means in the render step.
- **`global`**: `resolve_timeout: 5m`.
- **`route`**: groups by `alertname` (wait 30s, interval 5m, repeat 12h). Unmatched alerts go to `@RECEIVER_DEFAULT@`, which is email only, or `null` when no email knobs are set. Sub-routes:
  - `Watchdog` goes to `@RECEIVER_WATCHDOG@` with `group_wait: 0s`, a 30s group interval and a 1m repeat. It is an always-firing heartbeat, so silence on the far end means the stack is dead.
  - `AlertmanagerNotificationsFailing` with `integration="email"` goes to `@RECEIVER_NOTIFY_FAILING@`, the webhook.
  - Any other `AlertmanagerNotificationsFailing` goes to `@RECEIVER_DEFAULT@`, email.
  - `severity="critical"` goes to `@RECEIVER_CRITICAL@`.
- **`receivers`**: all five are always defined, and an emptied receiver notifies no one.
  - `null` is the sink for routes whose knob is empty.
  - `email` sends through SMTP, with optional `smtp-auth` (username plus `smtp-password` file).
  - `critical` fans out to every enabled channel: email, `webhook-configs` (`webhook` and `ntfy`), `telegram` and `pushover`.
    - ntfy has `send_resolved: false` and an optional bearer token (`ntfy-auth`).
    - Pushover uses priority 2 when firing and 0 on resolve, with `retry: 5m` and `expire: 1h`.
  - `webhook` posts to `webhook-url`.
  - `heartbeat` posts to `heartbeat-url`, with optional bearer auth (`heartbeat-auth`).
- **`inhibit_rules`**
  - `DependencyUnavailable` for the database mutes `HighErrorRate`, `HighP95Latency` and `UnhandledRejections`.
  - `DependencyUnavailable` for the queue mutes `QueueJobsParked` and `WebhookRetriesStalled`.
  - `ApiDown` mutes `ApiRestarting`.

## Relationships

The file lives alongside `gatus.dev.config.yaml` and `loki.config.yaml` in `docker/observability/`. The template does not reference either file, so no interaction is visible from its content.

## Notes

- A broken channel must report through the other one. The email-failing alert goes to the webhook, and any other failing channel (including the heartbeat, which is also a webhook) goes to email. Otherwise the failure would be silent.
- Secrets are read from files under `@SECRETS_DIR@` (`smtp-password`, `webhook-url`, `ntfy-url`, `ntfy-token`, `telegram-bot-token`, `pushover-user-key`, `pushover-token`, `heartbeat-url`, `heartbeat-token`).
- The ntfy URL gets `?template=alertmanager&priority=urgent` appended by the render step. Because priority is part of the URL, resolutions would also buzz, so ntfy has `send_resolved: false`.
- `webhook` and `ntfy` are two items in one `webhook_configs` list, so they cannot be given separate keys.
- `AuditSinkFailing` is deliberately never an inhibit target, because a gap in the audit trail is real whatever the cause.
- Inhibit rules need no `equal` labels, because there is one app.
