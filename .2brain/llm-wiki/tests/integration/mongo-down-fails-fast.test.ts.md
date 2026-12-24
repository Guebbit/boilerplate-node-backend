---
source: tests/integration/mongo-down-fails-fast.test.ts
source_sha256: 931e69e6391de09ad23dcb67ff74cc6702db33bf16a3c8273fed93fd35e196d8
context_sha256: cc0ac0179026863d6b0e99fe71cbf618631be9f162ac26bd3c85dd3978ad7e5b
generated_at: 2026-12-24T04:32:24.682089+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/mongo-down-fails-fast.test.ts

## Purpose
Integration test that verifies a Mongo outage while the app is running produces a fast `503` (with `Retry-After`) on reads. It must answer within the server-selection limit, not wait for the driver's 30 s default. The test starts its own `mongod` because it stops it mid-test.

## Key elements
- `ANSWER_BUDGET_MS` (6000): upper bound for the whole response time. The comment gives the server-selection limit as 5 s.
- `server`: the `EphemeralMongo` this test owns. It is set to `undefined` once stopped.
- `beforeAll` (120 s timeout):
  - Starts an in-process mongod with `startInProcessMongod(undefined)` and points `NODE_DB_URI` at it via `setEnvironment`.
  - Spies on `mongoose.connect` so `JEST_DRIVER_OPTIONS` is merged into the options. The comment says jest's sandbox needs the driver's `os` supplied, or the handshake never completes.
  - Calls `createApp().boot()` to open the connection the way the web process does.
- `afterAll`: calls `stopDatabase()`, then `server?.stop()`.
- Test `answers a read with 503 and Retry-After inside the server-selection limit` (30 s timeout):
  - Stops the mongod, then times a `GET /notes/65dc8a99604c307b702b5ccc` through `api()`.
  - Expects status 503, a defined `retry-after` header, and elapsed time under `ANSWER_BUDGET_MS`.
  - Expects `mongoose.connection.readyState` not to be `1`.

## Relationships
- `scenarios/support/ephemeral-mongod.ts`: provides `startInProcessMongod`, which starts the dedicated server.
- `scenarios/support/ephemeral-mongo.ts`: provides the `EphemeralMongo` type, used for the `server` handle (`uri`, `stop()`).
- `src/app.ts`: `createApp().boot()` opens the DB connection as the web process does.
- `src/infrastructure/runtime/database.ts`: `stopDatabase` is used in teardown.
- `tests/support/environment.ts`: `setEnvironment` sets `NODE_DB_URI`.
- `tests/support/database.ts`: `JEST_DRIVER_OPTIONS` is merged into the mongoose connect options.
- `tests/support/api.ts`: `api()` is the HTTP client for the request.

## Notes
- The server is stopped after a successful connection on purpose. A connection that never opened would instead retry for minutes at boot, which is a different behaviour.
- The test does not use the suite's shared mongod, because stopping it would affect other tests.
- Because `afterAll` calls `server?.stop()`, the already-stopped server is skipped (`server` is `undefined`).
