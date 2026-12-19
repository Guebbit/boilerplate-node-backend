---
source: docker/observability/alertmanager-routes-test.sh
generated_at: 2026-12-19T04:20:14.253843+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/alertmanager-routes-test.sh

## Purpose

A POSIX shell test script that verifies the Alertmanager alert routing and inhibit rules. It renders the config template for many combinations of environment "knobs" (email, webhook, heartbeat, ntfy, Telegram, Pushover, and `*_FILE` secret variants). It validates each result with `amtool check-config` and asserts which receiver each alert lands on with `amtool config routes test`. It also starts a real `alertmanager` daemon to check what the inhibit rules hold back. It is meant to run inside the `prom/alertmanager` image, which has `amtool` and busybox. The header comment gives the `docker run` command.

## Key elements

- `render` runs the renderer script with a clean environment (`env -i`) containing only the `NAME=value` arguments. It writes the rendered config and a secrets directory, both under a temporary work directory. It then runs `amtool check-config` on the output.
- `expect <receiver> <label=value>...` runs `amtool config routes test --verify.receivers` and exits 1 with a `FAIL:` message if the alert doesn't route to that receiver.
- `has` and `lacks` do a fixed-string `grep` on the rendered config and fail if the text is missing (`has`) or present (`lacks`).
- Scenario blocks, each introduced by an `echo` line:
  - **Receiver routing across knob combinations:**
    - all knobs set
    - email only
    - webhook only
    - every knob empty
  - **Push channels:**
    - ntfy only. The URL gets `?template=alertmanager&priority=urgent`, `send_resolved` is false, and no other channel configs appear.
    - ntfy URL that already has a query (joined with `&`), plus a bearer token
    - Telegram only, and the requirement for both token and chat ID
    - Pushover only. Priority is 2 while firing and 0 on resolution, with `retry: 5m` and `expire: 1h`. It also needs both the user key and the token.
    - every channel on, with one critical receiver holding them all and warnings staying on email. `webhook_configs:` must appear exactly twice, once in `critical` and once in `webhook`.
  - **Secrets from files:**
    - ntfy and Telegram secrets read from `*_FILE` variables. The values must not appear in the config, and the secret file mode must be `600`.
    - SMTP password read from a file
    - webhook URL and heartbeat token read from files
    - an empty webhook file leaves the webhook route off
    - an empty password file counts as unset, so SMTP auth stays off
    - a missing named secret file makes the render fail, and the error names the file. The plain variable does not stand in for it.
    - only one trailing newline is stripped from a secret file
  - **Value escaping:** values containing `/`, `&` and `'` survive the render.
- Inhibit-rules section: renders an email-only config, then starts `alertmanager` in the background on `127.0.0.1:19093` with a `trap` to clean up. The visible part of the file ends partway through this block.

## Relationships

- No graph neighbors are listed.
- It depends on two sibling files in the same directory: `alertmanager-render.sh` (the renderer it calls) and `alertmanager.config.template.yaml` (the template it renders). Neither is a listed graph neighbor.

## Notes

- It uses `set -eu` and a `mktemp -d` work directory. The test's secret-file inputs go in an `in` subdirectory of it.
- Receiver names used in assertions are `heartbeat`, `webhook`, `email`, `critical` and `null`. `null` means the alert is dropped, because no channel is configured for it.
- Some checks look inside the rendered YAML (for example `url_file`, `bot_token_file` and `credentials_file` paths under the work directory's `secrets` folder), so they depend on the template's exact output format.
- `amtool` has no static test for inhibit rules, which is why the script runs the real daemon.
