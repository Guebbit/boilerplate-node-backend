---
source: tests/unit/infrastructure/http/middlewares/connection-close.test.ts
source_sha256: 470a32a6e8f38d3d33a3813fcd840a1d088c0fc8ff63a54530ffb81874006e32
context_sha256: 836f75d70d43fe863dadbb7d6881ca1919d862d40a1672ba1b448ae6bc8816a5
generated_at: 2026-12-14T13:46:53.142962+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/connection-close.test.ts

## Purpose
Tests `closeWhileDraining` over real sockets. The test checks the `Connection` header that Node sends back on a keep-alive agent. Node decides whether the socket stays reusable from the header this middleware sets. The file checks that connections stay reusable while the process is serving and are told to close once it is draining.

## Key elements
- `beforeAll` builds an Express app with `closeWhileDraining` mounted first. It adds two routes:
  - `/` replies 200 immediately.
  - `/slow` holds its reply until the test calls `answerSlow()`.
  
  The app starts through `listenOn(app, 0, '127.0.0.1')` on an ephemeral port. The suite also creates a `keepAlive: true` `http.Agent`.
- `afterAll` destroys the agent and closes the server.
- `get(path)` makes one request through the shared keep-alive agent. It resolves with the `IncomingMessage` after the body has been drained and `end` has fired.
- `expectSlow()` and `arrive` form a hand-off. `expectSlow()` creates the `slowArrived` promise. The `/slow` handler calls `arrive()` so the test knows the request has reached the server.
- `answerSlow` is set by the `/slow` handler and finishes the pending response.
- Test cases, in order:
  1. While serving, `connection` is `keep-alive`.
  2. A `/slow` request that began before `markServerDraining()` and was answered after it gets `connection: close`.
  3. A new request made after the signal gets `connection: close`.

## Relationships
- `src/infrastructure/http/middlewares/connection-close.ts` is the unit under test (`closeWhileDraining`).
- `src/infrastructure/runtime/readiness.ts` provides `markServerDraining()`, which switches the process into the draining phase.
- `src/infrastructure/runtime/server-lifecycle.ts` provides `listenOn`, which starts the test server.

## Notes
- The process phase is module state with no reset, so test order matters. The serving case must run first and the draining cases after. Reordering the cases, or adding a serving-phase test after the signal, would break the suite.
- The test uses a keep-alive agent so that a closed socket would show up in the result.
- The second case shows that the header is decided when the response is sent, not when the request arrives.
