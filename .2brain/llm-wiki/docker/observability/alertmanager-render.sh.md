---
source: docker/observability/alertmanager-render.sh
source_sha256: c9ef94da9ee8e2e1bebb1694211f092308dbebacbfd76e537625acb36795a02c
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:39:14.931942+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/alertmanager-render.sh

## Purpose
A POSIX `sh` script (busybox-compatible, no `envsubst` or bash) that renders an Alertmanager config from a template using environment variables. Optionally it then `exec`s Alertmanager on the result. Receivers whose settings are missing are turned off, and secrets are written to separate files instead of the config. The header points to `docs/operate/prometheus.md#alert-routing` for the rationale.

## Key elements
- **Usage:** `alertmanager-render.sh <template> <out-config> <secrets-dir> [command args...]`. If extra arguments are given, the script `exec`s them after rendering (the container entrypoint use).
- **`escape`**: escapes a value for a sed replacement (`\`, `/`, `&`) and for a single-quoted YAML scalar (`'` becomes `''`).
- **`write_secret name value`**: writes a value to `<secrets-dir>/<name>` under `umask 077`.
- **`read_secret plain file_path`**: sets the global `$secret` from the file if one is named and non-empty, otherwise from the plain variable.
  - It drops one trailing newline (LF or CRLF), treats an empty file as unset, and exits 1 if a named file is missing or unreadable.
  - It uses a global instead of command substitution so that multiple trailing newlines are not stripped.
  - Its header comment says the rule is the same as `secret-files.ts`.
- **Inputs (env):**
  - Email: `ALERT_EMAIL_TO`, `ALERT_EMAIL_FROM` (defaults to the SMTP user), `NODE_SMTP_HOST`, `NODE_SMTP_PORT` (default 587), `NODE_SMTP_USER`, `NODE_SMTP_PASS`.
  - Webhook: `ALERT_WEBHOOK_URL`.
  - Heartbeat: `ALERT_HEARTBEAT_URL`, `ALERT_HEARTBEAT_TOKEN`.
  - Push: `ALERT_NTFY_URL`, `ALERT_NTFY_TOKEN`, `ALERT_TELEGRAM_BOT_TOKEN`, `ALERT_TELEGRAM_CHAT_ID`, `ALERT_PUSHOVER_USER_KEY`, `ALERT_PUSHOVER_TOKEN`.
  - `ALERT_SMTP_REQUIRE_TLS` (default `true`).
  - Every secret except the Telegram chat id also accepts a `<NAME>_FILE` variant, which takes precedence.
- **Feature flags** (`email`, `hook`, `beat`, `push_ntfy`, `push_telegram`, `push_pushover`): each group is on only when everything it needs is set. Email needs `to`, `from` and `smtp_host`. Telegram needs a token and a chat id. Pushover needs a user key and a token.
- **Receiver selection**: `default`, `failing`, `watchdog` and `critical` each resolve to a receiver name, or to `null` if their group is off. `critical` is on if any of email, webhook, ntfy, Telegram or Pushover is on.
- **Template rendering**: the `drop` string is a list of sed range-delete expressions for `# BEGIN x` / `# END x` marker blocks of disabled groups. It is `eval`ed into a `sed` over the template, and a second `sed` removes the remaining markers and substitutes the placeholders:
  - `@RECEIVER_*@`
  - `@ALERT_EMAIL_TO@`, `@ALERT_EMAIL_FROM@`, `@ALERT_SMTP_HOST@`, `@ALERT_SMTP_PORT@`, `@ALERT_SMTP_USER@`
  - `@SECRETS_DIR@`
  - the literal strings `chat_id: ALERT_TELEGRAM_CHAT_ID` and `require_tls: ALERT_SMTP_REQUIRE_TLS`
- **ntfy URL**: the script appends `template=alertmanager&priority=urgent`, using `&` instead of `?` if the URL already has a query.

## Relationships
No graph neighbors. The script is self-contained and has no recorded dependency-graph connections. It takes the template path as its first argument and expects that template to contain the `BEGIN`/`END` markers and placeholders listed above.

## Notes
- The secrets directory is created with mode 700 and each secret file is 0600. URLs, tokens and the SMTP password are kept out of the rendered config, so they do not appear in `/api/v2/status` or on the container's command line. The config refers to them through `@SECRETS_DIR@`.
- All secret files are written on every run, empty when the value is unset.
- The `eval` only expands the fixed `-e` list the script builds itself, never environment values. Values reach the template only through `escape`d sed replacements.
- A named but missing `_FILE` stops the render on purpose. Falling back to the plain variable could start Alertmanager with no credential.
- The `smtp-auth`, `ntfy-auth` and `heartbeat-auth` blocks are dropped when their password or token is empty. The `webhook-configs` block is dropped only when both the webhook and ntfy are off.
- Dev sets variables and production sets `_FILE` paths. A plain-SMTP sink such as mailpit needs `ALERT_SMTP_REQUIRE_TLS=false`.
- The heartbeat URL is treated as a secret file and written to `heartbeat-url`, but it is read only from the plain variable, with no `_FILE` form.
