---
source: docker/observability/alertmanager-routes-test.sh
generated_at: 2026-12-14T06:52:57.932348+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/alertmanager-routes-test.sh

## Purpose
A POSIX shell test script that checks Alertmanager's alert routing and inhibit rules. It renders the config template for many combinations of environment variables ("knobs"). It validates each result with `amtool check-config` and asserts which receiver each alert lands on with `amtool config routes test`. It also starts a real `alertmanager` daemon to observe what gets inhibited. It runs inside the `prom/alertmanager` image, which provides `amtool`, `alertmanager` and busybox. The header comment gives the `docker run` invocation.

## Key elements
- `render NAME=value...`: runs `alertmanager-render.sh` under `env -i` with only the given variables. It reads `alertmanager.config.template.yaml` and writes a rendered `alertmanager.yml` and a `secrets` directory, both in a temporary work directory. It then runs `amtool check-config` on the output.
- `expect <receiver> <label=value>...`: asserts that an alert with those labels routes to the given receiver. It uses `amtool config routes test --verify.receivers` and exits 1 with a `FAIL:` message otherwise.
- `has` / `lacks <text>`: fixed-string grep assertions that the rendered config does or does not contain a line.
- Scenarios, in order:
  - Routing by channel: all knobs set, email only, webhook only, and every knob empty. The receivers involved are `heartbeat`, `email`, `webhook`, `critical` and `null`.
  - Push channels: ntfy, Telegram, Pushover, and all channels at once.
  - Secrets from `*_FILE` variables: file contents land in the work directory's `secrets/*` files and never in the config. Secret files are mode 600, and one trailing newline is stripped.
  - Edge cases: empty secret files count as unset, and a missing named secret file fails the render.
  - Special characters: values containing `/`, `&` and `'` survive rendering.
  - Inhibit rules: a real `alertmanager` daemon is started on `127.0.0.1:19093` and its pid is kept for cleanup.

## Relationships
- It has no graph neighbors. At runtime it calls `alertmanager-render.sh` and reads `alertmanager.config.template.yaml`, both located by `dirname "$0"`, so it tests their output. They are not tracked as dependencies of this page.

## Notes
- It uses `set -eu` and a `mktemp -d` work directory.
- Expected behavior visible in the assertions:
  - Without any critical channel, `critical` alerts go to `null`.
  - Warnings go to `email` only when email is configured.
  - `Watchdog` goes to `heartbeat` only when the heartbeat URL is set.
  - `AlertmanagerNotificationsFailing` is routed to the channel opposite the failing integration.
  - With ntfy only, the topic URL gets `?template=alertmanager&priority=urgent` (or `&...` if it already has a query) and `send_resolved: false`.
  - Pushover uses priority 2 while firing and 0 on resolve.
  - With all channels on, `webhook_configs` appears exactly twice in the config, because the `critical` receiver holds both the webhook and ntfy items under one key.
- A missing secret file must fail the render and name the file. The plain variable does not stand in for it.
- The inhibit-rule section is cut off at the point where the daemon is started and a `trap` is set. This page does not cover its assertions.
