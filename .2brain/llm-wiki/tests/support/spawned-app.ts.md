---
source: tests/support/spawned-app.ts
source_sha256: 2367bf94b39853bf1b1976b81e28ec1dc67f1d8d8cc40b2d707860710316cb3e
context_sha256: bfae27c9e38485fc37097b2a3dd3ad3a83764f133442d8165d052a9430d35802
generated_at: 2026-12-14T13:32:25.272661+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spawned-app.ts

## Purpose
Shared helpers for test suites that boot the real app as a child process (used by `tests/replicas/` and `tests/broker/`). It provides a free port, a wait for the listener, an environment that boots like a fresh checkout, a marker counter over the child's output, and a single way to stop the child.

## Key elements
- `freePort()`: binds a server to port `0` and returns the port the OS assigned, so concurrent runs don't collide on a fixed port (`EADDRINUSE`).
- `waitForListening(port, timeoutMs)`: polls `127.0.0.1:port` with a TCP connect through `retryUntil` every 250 ms. It rejects with a descriptive error if nothing accepts connections within the timeout.
- `bootableEnvironment({ port, dbUri })`: returns `process.env` overlaid with everything the child needs to boot. This covers `NODE_ENV`, port variables, the DB URI, token and encryption secrets, legal and support contact details, and the log level.
- `createMarkerCounter(marker)`: returns `{ count(), feed(chunk) }`. It counts occurrences of a marker across streamed output chunks, including markers split between two chunks.
- `stopChild(child)`: sends SIGTERM and waits for exit. It SIGKILLs after 30 s (`STOP_GRACE_MS`) and resolves `null` in that case. If the child has already exited, it resolves immediately with the existing exit code.

## Relationships
- Imports `retryUntil` from `tests/support/eventually.ts` (via the `@tests/eventually` alias) for `waitForListening`.
- `tests/replicas/support/copies.ts` is named in a comment as the place that waits for the ready line `Server listening on port`. `bootableEnvironment` is documented as used by the single-process copies of `tests/replicas`.
- `tests/broker/worker-shutdown.test.ts` is a graph neighbor and is consistent with the stated broker-suite use of these helpers. The file itself does not name it.

## Notes
- `NODE_ENV` is deliberately `development`, not `test`. A comment explains that `assertModuleConfig` skips its presence checks under `NODE_ENV=test`, so `development` makes it run for real against the secrets set here. Tests load no `.env`, so the child would refuse to boot without them.
- `NODE_LOG_LEVEL` is forced to `info`. A higher level from a developer's `.env` would hide the ready line, and waiters would never see it.
- The marker counter's `tail` keeps one character fewer than the marker. This stops a marker that ends exactly on a chunk boundary from being counted twice.
- `stopChild` resolves `null` both when a signal ended the child (including its own SIGKILL) and when the grace timer fires. Its timer is `unref`'d but isn't cleared on a clean exit.
- The secrets and legal details in the environment are fixed test values.
