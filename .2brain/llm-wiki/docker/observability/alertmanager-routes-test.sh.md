---
source: docker/observability/alertmanager-routes-test.sh
source_sha256: 433198e299ae455ef69daec2fc91194e1290508f1fd25eaeabaf1664299ed9e1
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:13:50.809726+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/alertmanager-routes-test.sh

## Purpose
A POSIX shell test script that checks the Alertmanager config rendering and alert routing. For many combinations of environment "knobs", it renders the config template, validates the result with `amtool check-config`, and asserts which receiver each alert lands on with `amtool config routes test`. It also starts a real `alertmanager` daemon to check the inhibit rules, because `amtool` has no static test for those. It runs inside the Alertmanager image, which carries `amtool` and busybox:

```
docker run --rm --entrypoint sh -v "$PWD/docker/observability:/obs:ro" \
  prom/alertmanager:v0.35.0 /obs/alertmanager-routes-test.sh
```

## Key elements
- `render NAME=value...` runs the render script with a clean environment (`env -i`) and only the given variables. It reads the config template and writes the rendered config plus secret files into a temporary work directory. It then runs `amtool check-config` on the output.
- `expect <receiver> label=value...` asserts that an alert with those labels routes to the given receiver. It uses `amtool config routes test --verify.receivers`, and on failure it prints `FAIL: ...` and exits 1.
- `has` / `lacks <text>` assert that the rendered config does or doesn't contain a fixed string (`grep -qF`).
- Scenario blocks, each announced with `echo`:
  - **Receiver routing across knob combinations:** all knobs set, email only, webhook only, and every knob empty. The receivers involved are `heartbeat`, `webhook`, `email`, `critical` and `null`. Alerts used include `Watchdog`, `AlertmanagerNotificationsFailing`, `ApiDown`, `HighErrorRate` and `BackendErrorLogs`.
  - **Push channels:**
    - ntfy: the URL gets `?template=alertmanager&priority=urgent`, or `&...` if it already has a query. A token adds a bearer credentials file. `send_resolved: false` is set.
    - Telegram: needs both the bot token and the chat ID.
    - Pushover: needs both the user key and the token, uses priority 2 while firing and 0 on resolution, with `retry: 5m` and `expire: 1h`.
    - All channels on at once.
  - **`*_FILE` secret variants:** ntfy URL, Telegram token, SMTP password, webhook URL and heartbeat token can come from files. Secrets must not appear in the config, and the Telegram token file must have mode 600. An empty file counts as unset. A missing named file fails the render and the error names the file. Only one trailing newline is stripped.
  - **Special characters:** values containing `/`, `&` and `'` survive the render.
  - **Inhibit rules:** renders an email-only config, then starts `alertmanager` in the background on `127.0.0.1:19093`. The shown part of the script sets a `trap` to clean up the daemon.

## Relationships
- Invokes a render script and a config template that sit in the same directory as this file. Neither is a listed graph neighbor.
- Depends on `amtool` and `alertmanager` from the `prom/alertmanager` image.
- No other files are linked in the dependency graph.

## Notes
- `set -eu` is on, and the work directory is a `mktemp -d` directory that holds the rendered config, the secrets, the input files and the daemon log and data.
- A comment notes that the webhook and ntfy items must sit under a single `webhook_configs` key in the `critical` receiver. A duplicate key would be refused by the daemon. The test counts two `webhook_configs:` occurrences, one in `critical` and one in `webhook`.
- Warning-severity alerts go only to email when email is configured. With only push channels set, they route to `null`.
