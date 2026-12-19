---
source: tests/unit/infrastructure/http/middlewares/connection-close.test.ts
source_sha256: a7d322ee128f141c286c07e09d762c119b007ea6498cea8922c0fefb0c07403c
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-19T04:46:46.932842+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/connection-close.test.ts

## Purpose
Unit tests for the `closeWhileDraining` Express middleware. They run it over real HTTP sockets with a keep-alive agent and check the `Connection` response header. Node decides whether a connection stays reusable from that header, so the tests assert on it. The tests check that responses keep the connection open while the process is serving and answer `Connection: close` once it is draining.

## Key elements
- `beforeEach`: calls `jest.resetModules()` and dynamically imports `markServerDraining`, `closeWhileDraining` and `listenOn`. It builds an Express app that uses the middleware and has two routes. `/` answers 200 immediately. `/slow` holds its response until the test calls `answerSlow`. It starts the app with `listenOn(app, 0, '127.0.0.1')` (ephemeral port) and creates a `keepAlive` `http.Agent`.
- `afterEach`: destroys the agent and closes the server.
- `get(path)`: helper that makes one request through the shared keep-alive agent. It resolves with the response once the body has ended.
- `expectSlow()`: arms the `slowArrived` promise. The `/slow` handler resolves it through `arrive`, so a test can wait until the request has reached the server.
- `markServerDraining`, `answerSlow`, `slowArrived`, `arrive`: per-case module-level state that coordinates the tests.
- Test cases in `describe('closeWhileDraining')`:
  - While serving, the response has `connection: keep-alive`.
  - A request that began before the draining signal and finishes after it gets `connection: close`.
  - A request that begins after the signal gets `connection: close`.

## Relationships
- Imports `closeWhileDraining` from `@infrastructure/http/middlewares/connection-close`, the code under test.
- Imports `markServerDraining` from `@infrastructure/runtime/readiness` to switch the process phase to draining.
- Imports `listenOn` from `@infrastructure/runtime/server-lifecycle` to start the test server.
- Uses `express` and `node:http`. The graph shows no other file dependencies.

## Notes
- The process phase is module state with no reset. `jest.resetModules()` plus dynamic imports in `beforeEach` give every case a fresh module instance that starts in the serving phase, so the tests do not depend on run order.
- `arrive` is declared with `let` below the `beforeEach` that references it. This is safe because it is only called at request time.
- The "began before the signal" case checks that the header is decided when the response is sent, not when the request arrives.
