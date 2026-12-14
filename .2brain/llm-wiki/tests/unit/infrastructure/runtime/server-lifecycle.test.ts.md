---
source: tests/unit/infrastructure/runtime/server-lifecycle.test.ts
source_sha256: b22c5798e48d90034bcc8e9aae32fbbf28ec0273abb4821455426bd6ff8ff114
context_sha256: bced4389823c6e328ed2c734e79d08fee4f140e539e73eaef71a00c35b7c13fe
generated_at: 2026-12-14T09:14:01.760235+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/server-lifecycle.test.ts

## Purpose
Unit tests for `src/infrastructure/runtime/server-lifecycle.ts`, covering binding a server, a failed boot, and closing a server that still has connections open. They use real sockets on an ephemeral loopback port (`127.0.0.1`, port 0), because the behaviour under test belongs to Node and Express, and a stub would only restate it.

## Key elements
- `listenEphemeral()`: helper that calls `listenOn(express(), 0, '127.0.0.1')`.
- `portOf(server)`: reads the assigned port from `server.address()`.
- `describe('listenOn')`:
  - Resolves with a server whose `listening` is `true`.
  - Rejects with `EADDRINUSE` when the port is already held, instead of reporting success.
- `describe('closeServer')`: closing does not hang on an idle keep-alive connection. It uses a keep-alive `http.Agent` and expects `closeServer` to resolve with `undefined`.
- `describe('closeServer with a stream open')`:
  - Sets `NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS` to `600000` through `setEnvironment`.
  - Opens an SSE stream on `/stream` through `openSseStream`.
  - Calls `closeServer` and asserts the client receives exactly `retry: <digits>\n\n` once the stream ends.
- `describe('failBoot')`:
  - Runs the teardown callback, then calls `process.exit(1)`.
  - Still exits with 1 when the teardown rejects.
  - `process.exit` is mocked with `jest.spyOn` and restored afterwards.

## Relationships
- `src/infrastructure/runtime/server-lifecycle.ts`: the module under test (`listenOn`, `closeServer`, `failBoot`).
- `src/infrastructure/http/sse.ts`: supplies `openSseStream`, which the test calls with the response, a user id (`'user-1'`) and a callback. It opens the live stream that `closeServer` must end with a reconnect delay.
- `tests/support/environment.ts`: supplies `setEnvironment`, used to set the graceful-shutdown timeout. It is imported as `@tests/environment`.

## Notes
- The shutdown timeout is set far above the test's own timeout. The stream test can therefore only pass if `closeServer` actively ends the stream, not if it waits for a forced cut.
- The stream test gets the response headers before calling `closeServer`, so the stream is known to be open when the close begins.
- Some tests call `closeServer` at the end of the test body, and the keep-alive test then calls `agent.destroy()`. A failing assertion would skip that cleanup.
