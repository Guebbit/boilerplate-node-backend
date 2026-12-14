---
source: tests/support/spawned-app.ts
source_sha256: bf8b2fb24bad2bea9dd21c06ba6713b753c934a9dd3f80bead6b9104ec0847a6
context_sha256: 1f7630f6de779639a76506d9fdd6588d8941340d57d5db117d7b3523249157de
generated_at: 2026-12-14T08:51:58.549608+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/spawned-app.ts

## Purpose
Shared helpers for test suites that boot the real app as a child process (used by `tests/replicas/` and `tests/broker/`). It provides a free port, a wait for the listener, an environment that boots like a fresh checkout, a marker counter over the child's output, and a single way to stop the child.

## Key elements
- `freePort()` — binds a server to port `0` and reads back the OS-assigned port, avoiding fixed ports and `EADDRINUSE` clashes between concurrent runs.
- `waitForListening(port, timeoutMs)` — polls `127.0.0.1:port` with a TCP connect via `retryUntil` (250 ms interval). It rejects with a descriptive error on timeout.
- `bootableEnvironment({ port, dbUri })` — returns `process.env` overlaid with `NODE_ENV=development`, `NODE_PORT`/`PORT`, `NODE_DB_URI`, `NODE_URL`, a fixed `NODE_PII_ENCRYPTION_KEY`, `NODE_SUPPORT_EMAIL`, and `NODE_LOG_LEVEL=info`.
- `createMarkerCounter(marker)` — returns `{ count(), feed(chunk) }`. It counts marker occurrences across streamed output chunks, including markers split across chunk boundaries.
- `stopChild(child)` — sends SIGTERM and resolves with the exit code. It sends SIGKILL after 30 s (`STOP_GRACE_MS`) and resolves `null`. A child that has already exited resolves at once with its code.

## Relationships
- `tests/support/eventually.ts` — supplies `retryUntil` (imported as `@tests/eventually`), which `waitForListening` is built on.
- `tests/replicas/support/copies.ts` — the comment says it waits for the ready line `Server listening on port`, which `NODE_LOG_LEVEL: 'info'` keeps visible. `bootableEnvironment` is documented as used by the single-process copies there.
- `tests/broker/worker-shutdown.test.ts` — one of the suites that boots the app as a child process (per the module doc).

## Notes
- `NODE_ENV` is deliberately `development`, not `test`. `assertModuleConfig` (`src/kernel/module-config.ts`) skips its presence checks under `test`, and this suite wants them to run, so the required secrets are supplied explicitly.
- Tests load no `.env`, which is why those values are set here.
- `NODE_LOG_LEVEL` is forced to `info` so a developer's `.env` cannot hide the access/ready line.
- `createMarkerCounter` keeps a tail one character shorter than the marker. That stops a marker ending exactly on a chunk boundary from being counted twice.
- `stopChild` returns `null` both for signal-terminated exits and after the SIGKILL fallback. The 30 s grace exceeds the app's default 15 s shutdown budget (`NODE_SHUTDOWN_DELAY_MS` + `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS`).
