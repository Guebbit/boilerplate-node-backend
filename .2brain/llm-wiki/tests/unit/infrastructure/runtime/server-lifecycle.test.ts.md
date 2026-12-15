---
source: tests/unit/infrastructure/runtime/server-lifecycle.test.ts
source_sha256: b22c5798e48d90034bcc8e9aae32fbbf28ec0273abb4821455426bd6ff8ff114
context_sha256: bced4389823c6e328ed2c734e79d08fee4f140e539e73eaef71a00c35b7c13fe
generated_at: 2026-12-14T13:57:58.205211+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/server-lifecycle.test.ts

## Purpose
Unit tests for `src/infrastructure/runtime/server-lifecycle.ts`. They cover binding a server, a failed boot, and closing a server that still has connections open. The tests use real sockets on an ephemeral loopback port (`127.0.0.1`, port `0`). The file's header comment says the behaviour under test belongs to Node and Express, so a stub would only restate it.

## Key elements
- `listenEphemeral()`: helper that calls `listenOn(express(), 0, '127.0.0.1')` to bind a throwaway app.
- `portOf(server)`: helper that reads the assigned port from `server.address()`.
- `describe('listenOn')`:
  - Checks that the promise resolves with a server whose `listening` is `true`.
  - Checks that binding a port already held by another server rejects with `code: 'EADDRINUSE'`.
- `describe('closeServer')`: opens a keep-alive HTTP connection, lets the response end, then checks that `closeServer` resolves to `undefined` without waiting on the idle socket.
- `describe('closeServer with a stream open')`:
  - Sets `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS` to `'600000'`, a budget far longer than the test's own timeout.
  - Mounts a `/stream` route that calls `openSseStream(response, 'user-1', () => Promise.resolve(true))`.
  - Waits for the response headers, then calls `closeServer`.
  - Expects the client to receive a body matching `/^retry: \d+\n\n$/`. This shows the server ended the stream with a reconnect delay instead of waiting for the grace period.
- `describe('failBoot')`:
  - With `process.exit` mocked, checks that the teardown runs and then `exit(1)` is called.
  - Checks that `exit(1)` is still called when the teardown rejects.

## Relationships
- `src/infrastructure/runtime/server-lifecycle.ts`: the module under test. The file imports `listenOn`, `closeServer` and `failBoot` from it.
- `src/infrastructure/http/sse.ts`: supplies `openSseStream`. It creates the open SSE connection that `closeServer` must end.
- `tests/support/environment.ts`: supplies `setEnvironment`, used to set the shutdown timeout env var. The test imports it as `@tests/environment`.

## Notes
- The shutdown-timeout value is deliberately larger than the test timeout. The test can only pass if `closeServer` actively ends the SSE stream rather than waiting out the budget.
- `process.exit` is spied on and mocked in the `failBoot` tests. Each test calls `mockRestore()` at its end, which is skipped if an assertion throws first.
- The tests call `agent.destroy()` and `closeServer` to clean up their own connections and servers.
