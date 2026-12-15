---
source: tests/integration/mongo-down-fails-fast.test.ts
source_sha256: 931e69e6391de09ad23dcb67ff74cc6702db33bf16a3c8273fed93fd35e196d8
context_sha256: cc0ac0179026863d6b0e99fe71cbf618631be9f162ac26bd3c85dd3978ad7e5b
generated_at: 2026-12-14T13:13:08.581246+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/mongo-down-fails-fast.test.ts

## Purpose
Integration test checking that when MongoDB goes away while the app is running, a read request returns a 503 with a `Retry-After` header within seconds. It must not wait out the driver's 30 s server-selection timeout. It runs against its own `mongod` because the test stops the server.

## Key elements
- `ANSWER_BUDGET_MS` (6000): the time allowed for the whole response, including the wait for a server. The code comment gives the server-selection limit as 5 s.
- `server`: the `EphemeralMongo` handle this test owns. It is set to `undefined` once stopped.
- `beforeAll` (120 s timeout):
  - Starts an in-process mongod with `startInProcessMongod(undefined)`.
  - Points `NODE_DB_URI` at it with `setEnvironment`.
  - Spies on `mongoose.connect` so every call merges in `JEST_DRIVER_OPTIONS`. Without these options the handshake never completes in jest's sandbox.
  - Boots the app with `createApp().boot()`, which opens the connection the way the web process does.
- `afterAll`: calls `stopDatabase()`, then `server?.stop()`.
- The single test (30 s timeout):
  - Stops the mongod and starts a timer.
  - Sends `GET /notes/65dc8a99604c307b702b5ccc` through `api()`.
  - Expects status 503, a defined `retry-after` header, an elapsed time under `ANSWER_BUDGET_MS`, and `mongoose.connection.readyState` not equal to 1 (connected).

## Relationships
- `scenarios/support/ephemeral-mongod.ts`: supplies `startInProcessMongod`, which launches the dedicated mongod.
- `scenarios/support/ephemeral-mongo.ts`: supplies the `EphemeralMongo` type, used for the `server` handle and its `uri` and `stop()`.
- `src/app.ts`: `createApp().boot()` starts the app and opens the DB connection.
- `src/infrastructure/runtime/database.ts`: supplies `stopDatabase`, used in teardown.
- `tests/support/environment.ts`: supplies `setEnvironment`, used to set `NODE_DB_URI`.
- `tests/support/database.ts`: supplies `JEST_DRIVER_OPTIONS`, merged into the mongoose connect options.
- `tests/support/api.ts`: supplies `api()`, the HTTP client used for the request.

## Notes
- The ordering matters. The connection is opened first and the server is stopped afterwards. A connection that never opened would instead retry for minutes at boot, which is a different behaviour.
- The suite's shared mongod is deliberately not used, because this test stops its server.
- Setting `server = undefined` after the stop means `afterAll` skips a second stop.
- The `mongoose.connect` spy is installed before `boot()`. It lets caller options override `JEST_DRIVER_OPTIONS`.
