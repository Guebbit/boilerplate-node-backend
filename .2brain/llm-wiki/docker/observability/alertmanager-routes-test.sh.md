---
source: docker/observability/alertmanager-routes-test.sh
generated_at: 2026-12-19T05:58:22.494620+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/alertmanager-routes-test.sh

## Purpose
A POSIX shell test script that checks Alertmanager routing and configuration rendering. For each combination of notification "knobs" (environment variables), it renders the config template, validates it with `amtool check-config`, and asserts which receiver each alert is routed to with `amtool config routes test`. It also inspects the rendered YAML and secret files, and starts a real Alertmanager daemon to check inhibit rules. It is meant to run inside the `prom/alertmanager` image, which provides `amtool`, `alertmanager` and busybox.

## Key elements
- `render NAME=value...`: runs the sibling render script with a clean environment (`env -i`) containing only the given variables. The output goes to a rendered config in a temporary work directory, with secrets in a `secrets` subdirectory there. It then runs `amtool check-config` on the result.
- `expect <receiver> <label=value>...`: asserts via `amtool config routes test --verify.receivers` that an alert with those labels routes to the receiver. It exits 1 with a `FAIL` message if not.
- `has` / `lacks <text>`: fixed-string grep assertions on the rendered config.
- Scenarios, each rendered and asserted:
  - All knobs set, email only, webhook only, and every knob empty. These check routing to the `heartbeat`, `webhook`, `email`, `critical` and `null` receivers for `Watchdog`, `AlertmanagerNotificationsFailing`, `ApiDown`, `HighErrorRate` and `BackendErrorLogs`.
  - ntfy: the template and `priority=urgent` are added to the topic URL, with `?` or `&` as appropriate. A token adds `credentials_file`, and `send_resolved` is false.
  - Telegram and Pushover: each needs both of its settings. Pushover is urgent while firing and ordinary on resolution.
  - All channels on: one `critical` receiver holds them all, warnings stay on email, and `webhook_configs` appears exactly twice.
  - `*_FILE` variants for secrets: the ntfy URL, Telegram token, SMTP password, webhook URL and heartbeat token.
  - Secret-file edge cases:
    - Secret files get mode 600.
    - Only one trailing newline is stripped.
    - An empty file counts as unset.
    - A missing named file fails the render and the error names the file. The plain variable does not stand in for it.
  - Values containing `/`, `&` and `'` survive the render.
- Inhibit-rules section: renders an email-only config and starts `alertmanager` on `127.0.0.1:19093` in the background, with a `trap` to clean up. The shown content cuts off in this section.

## Relationships
- Invokes `alertmanager-render.sh` and `alertmanager.config.template.yaml` from the same directory (resolved via `dirname "$0"`). Neither is listed as a graph neighbor, so no dependency edges are recorded for them.
- Uses `amtool` and `alertmanager` from the Alertmanager image.

## Notes
- Run it with the Alertmanager image as the header comment shows: mount `docker/observability` read-only into the container and run this script with `sh` as the entrypoint, using `prom/alertmanager:v0.35.0`.
- It uses `set -eu` and fails on the first failed assertion.
- Renders run with `env -i`, so the host environment cannot leak into a scenario.
- The comments say `amtool` cannot test inhibit rules statically, which is why the daemon is started.
- Secrets must never appear in the rendered config, for example `lacks '123:dummy'` and `lacks 'from-file'`. The config references secret files via `*_file` keys.
- The listing is truncated, so the end of the inhibit-rules section is not documented here.
