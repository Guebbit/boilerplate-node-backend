---
source: docker/observability/alertmanager-routes-test.sh
source_sha256: 433198e299ae455ef69daec2fc91194e1290508f1fd25eaeabaf1664299ed9e1
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:24:52.107272+00:00
model: claude-code:claude-sonnet-5-5
---

# docker/observability/alertmanager-routes-test.sh

## Purpose
A POSIX shell test script that checks Alertmanager's alert routing and inhibit rules. It renders a config template for many combinations of environment "knobs" (email, webhook, heartbeat, ntfy, Telegram, Pushover, and `*_FILE` secret variants). It validates each result with `amtool check-config` and asserts which receiver each alert lands on. It also starts a real `alertmanager` daemon to test inhibition. It runs inside the `prom/alertmanager` image, which provides `amtool` and busybox:

```
docker run --rm --entrypoint sh -v "$PWD/docker/observability:/obs:ro" \
  prom/alertmanager:v0.35.0 /obs/alertmanager-routes-test.sh
```

## Key elements
- **`render`**: Runs the sibling render script with a clean environment (`env -i`) containing only the `NAME=value` arguments. It feeds that script the config template and writes the rendered config and a `secrets` directory into a temporary work directory. It then runs `amtool check-config`.
- **`expect <receiver> <label=value>...`**: Wraps `amtool config routes test --verify.receivers`. On a mismatch it prints `FAIL: ...` to stderr and exits 1.
- **`has` / `lacks`**: Fixed-string `grep` assertions on the rendered config.
- **Scenarios covered**, in order:
  - Routing: all knobs set, email only, webhook only, and every knob empty (everything routes to `null`).
  - Individual push channels: ntfy only, ntfy with an existing query string plus a bearer token, Telegram only, and Pushover only.
  - Partial credentials: Telegram needs both the bot token and chat id. Pushover needs both the user key and token.
  - Combined: every channel on.
  - `*_FILE` secrets: ntfy URL, Telegram token, SMTP password, webhook URL, and heartbeat token.
  - Edge cases: empty secret files, a missing secret file, and trailing-newline handling.
  - Escaping: a value with `/`, `&` and `'` in it.
  - Inhibit rules: runs a real daemon.

## Relationships
- The dependency graph lists no neighbors for this file.
- It invokes sibling files in its own directory, located through `$(dirname "$0")`: a render script and a config template.
- It uses `amtool` and `alertmanager` from the Alertmanager image.

## Notes
- It uses `set -eu` and a `mktemp -d` work directory. A `trap` cleans up the daemon, but the file is cut off before that part is visible.
- The ntfy URL gets `?template=alertmanager&priority=urgent` appended, or `&...` if it already has a query. Its receiver sets `send_resolved: false`, because the priority is part of the URL.
- Pushover priority is `2` while firing and `0` on resolution, with `retry: 5m` and `expire: 1h`.
- The "every channel on" case expects `webhook_configs:` exactly twice. This is one occurrence in `critical` and one in `webhook`. The comment says a duplicate key within a receiver would be refused by the daemon.
- Secrets must not appear in the rendered config (for example `lacks 'from-file'` and `lacks '123:dummy'`). Secret files must be mode `600`.
- Only one trailing newline is stripped from a secret file.
- A named `*_FILE` that is missing must fail the render and name the file. The plain variable must not stand in for it.
- An empty webhook file leaves the webhook route off. An empty SMTP password file leaves SMTP auth off.
- The inhibit-rule check uses a real daemon because `amtool` has no static test for inhibit rules. The daemon listens on `127.0.0.1:19093` with clustering disabled.
