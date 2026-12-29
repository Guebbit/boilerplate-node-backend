---
source: tests/support/spawned-app.ts
source_sha256: 2367bf94b39853bf1b1976b81e28ec1dc67f1d8d8cc40b2d707860710316cb3e
context_sha256: 1f7630f6de779639a76506d9fdd6588d8941340d57d5db117d7b3523249157de
generated_at: 2026-12-29T06:45:54.456333+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spawned-app.ts

## Purpose
Shared helpers for test suites that boot the real app as a child process (used by `tests/replicas/` and `tests/broker/`). It provides a free port, a wait for the listener, an environment that boots like a fresh checkout, a marker counter over the child's output, and a single way to stop the child.

## Key elements
- `freePort()`: binds a server to port `0` and returns the port the OS assigned. This avoids fixed ports and the `EADDRINUSE` clashes they cause between concurrent runs.
- `waitForListening(port, timeoutMs)`: retries a TCP connect to `127.0.0.1:port` every 250 ms through `retryUntil`. It rejects with a descriptive error if nothing accepts connections within the timeout.
- `bootableEnvironment({ port, dbUri })`: returns `process.env` overlaid with the variables a child needs to boot. These are `NODE_ENV=development`, the port variables (`NODE_PORT` and `PORT`), `NODE_DB_URI`, fixed token and encryption secrets, `NODE_URL`, legal and operator details, the support email and `NODE_LOG_LEVEL=info`.
- `createMarkerCounter(marker)`: returns `{ count(), feed(chunk) }`. It counts occurrences of a marker across streamed output chunks, including markers split across chunk boundaries.
- `stopChild(child)`: sends SIGTERM and resolves with the exit code. If the child hasn't exited after 30 s (`STOP_GRACE_MS`), it sends SIGKILL and resolves `null`. A child that has already exited resolves immediately with its `exitCode`.

## Relationships
- `tests/support/eventually.ts`: supplies `retryUntil`, which `waitForListening` uses.
- `tests/replicas/support/copies.ts`: referenced in a comment. It waits for the ready line `Server listening on port`, which depends on the log level being `info`. `bootableEnvironment` is documented as used by the single-process copies there.
- `tests/broker/worker-shutdown.test.ts`: one of the suites that boots the app as a child, per the module doc. `stopChild` and the other helpers here serve that use.
- `src/infrastructure/adapters/logger.ts` and `tests/support/container-engine.ts`: graph neighbors. The file itself shows no direct interaction with either.

## Notes
- `NODE_ENV` is deliberately `development`, not `test`. Under `test`, `assertModuleConfig` (`kernel/module-config.ts`) skips its presence checks. The suite wants those checks to run against the secrets set here.
- Tests load no `.env`, so the child refuses to boot without these secrets. They are hard-coded.
- `NODE_LOG_LEVEL: 'info'` is forced. A developer's higher level would hide the access line and the ready marker would never appear.
- The marker counter's `tail` holds one character fewer than the marker. This stops a marker that ends exactly on a chunk boundary from being counted twice.
- `stopChild` resolves `null` for any signal-caused exit, including its own SIGKILL. Its kill timer is `unref`'d and is not cleared when the child exits early.
