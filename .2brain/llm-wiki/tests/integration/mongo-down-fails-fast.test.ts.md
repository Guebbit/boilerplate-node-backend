---
source: tests/integration/mongo-down-fails-fast.test.ts
generated_at: 2026-12-19T04:43:13.097328+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/mongo-down-fails-fast.test.ts

## Purpose
Integration test checking that when MongoDB goes away while the app is running, a read request gets a 503 with a `Retry-After` header within seconds. It must not wait for the driver's 30 s server-selection timeout. The test starts its own `mongod` instead of using the suite's shared one, because it stops the server mid-test.

## Key elements
- `ANSWER_BUDGET_MS` (6000): upper bound for the whole response, including the wait for a server. The code comment gives the server-selection limit as 5 s.
- `server`: the `EphemeralMongo` instance this test owns. It is set to `undefined` once stopped.
- `beforeAll` (120 s timeout):
  - Starts an in-process mongod with `startInProcessMongod(undefined)`.
  - Points `NODE_DB_URI` at it with `setEnvironment`.
  - Spies on `mongoose.connect` so every call merges in `JEST_DRIVER_OPTIONS`. The comment says jest's sandbox needs the driver's `os` option, or the handshake never completes.
  - Opens the connection the way the web process does, with `createApp().boot()`.
- `afterAll`: calls `stopDatabase()`, then `server?.stop()`.
- The single test, "answers a read with 503 and Retry-After inside the server-selection limit" (30 s timeout):
  - Stops the mongod.
  - Times a `GET /notes/65dc8a99604c307b702b5ccc` request.
  - Expects status 503, a defined `retry-after` header, and elapsed time under `ANSWER_BUDGET_MS`.
  - Expects `mongoose.connection.readyState` not to be `1` (connected).

## Relationships
- `scenarios/support/ephemeral-mongod.ts`: provides `startInProcessMongod`, which launches the test's private mongod.
- `scenarios/support/ephemeral-mongo.ts`: provides the `EphemeralMongo` type, which exposes `uri` and `stop()`.
- `src/app.ts`: `createApp().boot()` opens the DB connection the same way the web process does.
- `src/infrastructure/runtime/database.ts`: `stopDatabase` is used for teardown.
- `tests/support/environment.ts`: `setEnvironment` sets `NODE_DB_URI`.
- `tests/support/database.ts`: `JEST_DRIVER_OPTIONS` is the option set merged into the spied `mongoose.connect` calls.
- `tests/support/api.ts`: `api()` sends the HTTP request to the app.

## Notes
- The ordering matters. The connection is opened first and the server stopped afterwards. A connection that never opened would instead retry for minutes at boot, which is a different behaviour.
- The `mongoose.connect` spy is never restored in this file.
- `afterAll` calls `stopDatabase()` before `server?.stop()`. `server` is already `undefined` if the test body ran, so the second call does nothing.
