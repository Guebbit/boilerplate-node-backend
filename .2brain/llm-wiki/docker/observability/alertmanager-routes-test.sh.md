---
source: docker/observability/alertmanager-routes-test.sh
generated_at: 2026-12-14T09:39:29.704960+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/alertmanager-routes-test.sh

## Purpose
A POSIX shell test that proves Alertmanager alert routing and inhibit rules. It renders the config template for many combinations of environment "knobs", validates each result with `amtool check-config`, and asserts which receiver each alert lands on with `amtool config routes test`. It then starts a real `alertmanager` daemon to observe what it inhibits. It runs inside the `prom/alertmanager` image, which carries `amtool` and busybox. The header gives the command: `docker run --rm --entrypoint sh -v "$PWD/docker/observability:/obs:ro" prom/alertmanager:v0.35.0 /obs/alertmanager-routes-test.sh`, which mounts this directory at `/obs` inside the container.

## Key elements
- `render NAME=value...`: runs the sibling render script with a clean environment (`env -i`, only `PATH` kept) and the given variables. It takes the config template as input and writes the rendered config plus secret files into a temporary work directory. It then runs `amtool check-config`.
- `expect <receiver> <label=value>...`: wraps `amtool config routes test --verify.receivers`. It prints `FAIL` and exits 1 if the alert does not route to that receiver.
- `has` / `lacks <text>`: fixed-string grep assertions on the rendered config.
- Scenarios (each prints a heading):
  - **Routing combinations:** all knobs set, email only, webhook only, every knob empty.
  - **Push channels:** ntfy (URL query handling `?` vs `&`, bearer token), Telegram, Pushover (both credentials required), and every channel on.
  - **Secrets from `*_FILE` variables:** ntfy URL, Telegram token, SMTP password, webhook URL, heartbeat token. This covers empty files counting as unset, a missing named file failing the render, only one trailing newline stripped, and mode 600 on secret files.
  - **Special characters:** values containing `/`, `&` and `'` survive the render.
  - **Inhibit rules:** renders an email-only config and starts `alertmanager` on `127.0.0.1:19093` in the background, with a `trap` to clean it up. The visible part ends there.

## Relationships
It invokes `alertmanager-render.sh` and reads `alertmanager.config.template.yaml` as the template input, both located next to it via `dirname "$0"`. These are referenced by path from the script content only, and it has no graph neighbors.

## Notes
- Receiver names expected in routes are `heartbeat`, `webhook`, `email`, `critical` and `null`. `null` means the alert is dropped when a channel is unconfigured.
- `amtool` has no static test for inhibit rules, which is why the script runs the daemon.
- Secrets must never appear in the rendered config. The config references `*_file` paths under the work directory's `secrets` folder instead. Checks such as `lacks '123:dummy'` and `lacks 'from-file'` enforce this.
- When several channels are on, the script counts `webhook_configs:` occurrences. It expects exactly two, one in `critical` and one in `webhook`, because a duplicate key in one receiver would make the daemon refuse the config.
- ntfy is expected to send `send_resolved: false`, because its priority is part of the URL. Pushover uses priority 2 while firing and 0 on resolution.
- The script uses `set -eu`, so any failing assertion aborts the run.
