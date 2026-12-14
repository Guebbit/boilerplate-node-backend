---
source: tests/unit/infrastructure/http/middlewares/connection-close.test.ts
source_sha256: 470a32a6e8f38d3d33a3813fcd840a1d088c0fc8ff63a54530ffb81874006e32
context_sha256: 836f75d70d43fe863dadbb7d6881ca1919d862d40a1672ba1b448ae6bc8816a5
generated_at: 2026-12-14T09:04:20.921916+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/connection-close.test.ts

## Purpose
Tests `closeWhileDraining` against a real Express server on real sockets with a keep-alive agent. Whether a connection stays reusable is decided by Node from the `Connection` header the middleware sets, so the tests assert on that response header rather than on mocks.

## Key elements
- `beforeAll` / `afterAll`: build an Express app with `closeWhileDraining` mounted, plus `/` (returns 200) and `/slow` (holds its response). The server is started with `listenOn(app, 0, '127.0.0.1')` on an ephemeral port, and an `http.Agent({ keepAlive: true })` is created. Teardown destroys the agent and closes the server.
- `get(path)`: sends one request through the keep-alive agent. It resolves with the response once the body has ended.
- `expectSlow()` / `arrive` / `slowArrived` / `answerSlow`: a small handshake for the `/slow` route. It lets a test know the request has reached its handler, then release the response later.
- Test cases, run in order:
  1. While serving, `Connection` is `keep-alive`.
  2. A request that began before `markServerDraining()` and was answered after it gets `Connection: close`.
  3. A request that begins after the signal gets `Connection: close`.

## Relationships
- `src/infrastructure/http/middlewares/connection-close.ts`: provides `closeWhileDraining`, the middleware under test.
- `src/infrastructure/runtime/readiness.ts`: provides `markServerDraining`, which the test calls to switch the process into the draining phase.
- `src/infrastructure/runtime/server-lifecycle.ts`: provides `listenOn`, used to start the test server.

## Notes
- The process phase is module state with no reset, so the tests depend on their order: serving first, draining after. Reordering them, or adding a serving-phase test after the second case, would break them.
- The second case is deliberately interleaved. It awaits `slowArrived`, then calls `markServerDraining()`, then `answerSlow()`. This shows that the header is decided when the response is sent, not when the request arrives.
