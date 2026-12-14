---
source: tests/integration/mongo-down-fails-fast.test.ts
generated_at: 2026-12-14T08:39:37.870414+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/mongo-down-fails-fast.test.ts

## Purpose
Integration test verifying that when MongoDB goes away while the app is running, a read request returns a 503 with a `Retry-After` header within seconds, rather than waiting for the driver's 30 s server-selection timeout. It uses its own `mongod` instead of the suite's shared one, because the test stops the server.

## Key elements
- `ANSWER_BUDGET_MS` (6000): the time allowed for the full response, including the wait for a server. The in-code comment gives the limit as 5 s.
- `server`: holds the test-owned `EphemeralMongo`. It is `undefined` once stopped.
- `beforeAll` (120 s timeout):
  - Starts an in-process mongod with `startInProcessMongod(undefined)`.
  - Points `NODE_DB_URI` at it via `setEnvironment`.
  - Spies on `mongoose.connect` so every call merges `JEST_DRIVER_OPTIONS` into the options. The comment says jest's sandbox needs the driver's `os` passed in, or the handshake never completes.
  - Boots the app with `createApp().boot()`, opening the connection the way the web process does.
- `afterAll`: calls `stopDatabase()`, then `server?.stop()`.
- The single test, `answers a read with 503 and Retry-After inside the server-selection limit` (30 s timeout):
  - Stops the mongod.
  - Sends `GET /notes/65dc8a99604c307b702b5ccc`.
  - Asserts status 503, a defined `retry-after` header, elapsed time under `ANSWER_BUDGET_MS`, and `mongoose.connection.readyState` not equal to 1.

## Relationships
- `scenarios/support/ephemeral-mongod.ts`: supplies `startInProcessMongod`, which starts the private mongod.
- `scenarios/support/ephemeral-mongo.ts`: supplies the `EphemeralMongo` type (`uri`, `stop()`).
- `src/app.ts`: `createApp().boot()` boots the app and opens the Mongo connection. The test imports it by relative path.
- `src/infrastructure/runtime/database.ts`: supplies `stopDatabase`, used in teardown.
- `tests/support/environment.ts`: supplies `setEnvironment`, used to set `NODE_DB_URI`.
- `tests/support/database.ts`: supplies `JEST_DRIVER_OPTIONS`, merged into the connection options passed to the spied `mongoose.connect`.
- `tests/support/api.ts`: supplies `api()`, the HTTP test client used for the request.

## Notes
- The connection must be opened before the server is stopped. A connection that never opened would retry for minutes at boot, which is a different behavior from the one under test.
- The `mongoose.connect` spy places `...options` after `JEST_DRIVER_OPTIONS`. Options passed by `start()` therefore win on conflicts.
- The test sets `server = undefined` after stopping, so `afterAll` does not stop it a second time.
