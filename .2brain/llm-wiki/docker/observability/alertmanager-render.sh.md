---
source: docker/observability/alertmanager-render.sh
source_sha256: c9ef94da9ee8e2e1bebb1694211f092308dbebacbfd76e537625acb36795a02c
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T06:52:41.881096+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/alertmanager-render.sh

## Purpose
A POSIX `sh` script (the image is busybox: no `envsubst`, no bash) that renders an Alertmanager config from a template using environment variables. When extra arguments are given, it then `exec`s Alertmanager on the result. It decides which notification channels are enabled, keeps secrets out of the config, and writes the secrets to separate files. Its header points to `docs/operate/prometheus.md#alert-routing` for the rationale.

## Key elements
- **Usage:** `alertmanager-render.sh <template> <out-config> <secrets-dir> [exec args...]`
- **`escape`**: escapes a value for a single-quoted YAML scalar inside a sed replacement. It escapes `\`, `/` and `&` for sed, and doubles `'` for YAML.
- **`write_secret`**: writes a value to `<secrets-dir>/<name>` under `umask 077`.
- **`read_secret`**: resolves a secret into the global `$secret`.
  - If a `_FILE` path is set, that file wins over the plain variable.
  - It strips exactly one trailing newline (LF or CRLF).
  - An empty file counts as unset.
  - A named file that is missing or unreadable exits with status 1.
  - It uses a global rather than command substitution because `$(...)` strips every trailing newline.
- **Input gathering:** reads these variables, using `_FILE` forms for the secrets:
  - SMTP: `NODE_SMTP_HOST`, `_PORT` (default 587), `_USER`, and `_PASS`.
  - Email and webhook: `ALERT_EMAIL_TO`, `ALERT_EMAIL_FROM` (defaults to the SMTP user), and `ALERT_WEBHOOK_URL`.
  - Heartbeat: `ALERT_HEARTBEAT_URL` and `ALERT_HEARTBEAT_TOKEN`.
  - ntfy: `ALERT_NTFY_URL` and `ALERT_NTFY_TOKEN`.
  - Telegram: `ALERT_TELEGRAM_BOT_TOKEN` and `ALERT_TELEGRAM_CHAT_ID`.
  - Pushover: `ALERT_PUSHOVER_USER_KEY` and `ALERT_PUSHOVER_TOKEN`.
  - TLS: `ALERT_SMTP_REQUIRE_TLS` (default `true`).
- **ntfy URL:** appends `template=alertmanager&priority=urgent`, using `?` or `&` depending on whether the URL already has a query.
- **Group flags:** `email`, `hook`, `beat`, `push_ntfy`, `push_telegram` and `push_pushover` are each on only when everything the group needs is present. Email needs to, from and the SMTP host. Telegram needs the token and the chat id. Pushover needs the user key and the token.
- **Receiver selection:** sets `default`, `failing`, `watchdog` and `critical` to a real receiver name, or to `null` when no channel backs it. `critical` is on if any of email, webhook, ntfy, Telegram or Pushover is on.
- **Template rendering:**
  1. Builds a `drop` list of sed range deletes for `# BEGIN x` / `# END x` marker blocks of disabled groups. The groups are email, smtp-auth, webhook, webhook-configs, ntfy, ntfy-auth, telegram, pushover, heartbeat and heartbeat-auth.
  2. Runs it through `eval sed`.
  3. Removes the remaining marker lines.
  4. Substitutes `@RECEIVER_*@`, `@ALERT_*@` and `@SECRETS_DIR@` placeholders, plus the literal `chat_id: ALERT_TELEGRAM_CHAT_ID` and `require_tls: ALERT_SMTP_REQUIRE_TLS`.
  5. Writes the result to `<out-config>`.
- **Final step:** if any arguments remain after the three positionals, it runs `exec "$@"`.

## Relationships
No graph neighbors; the script is self-contained. It reads whatever template path is passed as its first argument and writes the rendered config and secret files to the paths given as arguments.

## Notes
- Secrets (SMTP password, webhook URL, heartbeat URL and token, ntfy URL and token, Telegram bot token, Pushover keys) go to 0600 files in `<secrets-dir>`, which is chmod 700. They never go into the config, so they stay out of `/api/v2/status` and the container command line. The Telegram chat id is not a secret and is substituted directly into the config.
- The heartbeat URL is read only from the plain variable, but it is still written to a secret file.
- Every secret file is written on each run, even when its value is empty.
- The `eval` only expands the fixed `-e` expressions the script builds. Knob values are never evaluated.
- The `drop` list starts with a no-op `-e 's/^//'` so that `sed` always has an expression.
- A set but unreadable `_FILE` aborts the render. This is deliberate: falling back to the plain variable could start Alertmanager with no credential and send mail unauthenticated.
- Plain-SMTP sinks such as mailpit need `ALERT_SMTP_REQUIRE_TLS=false`.
