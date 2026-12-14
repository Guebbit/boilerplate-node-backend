---
source: tests/unit/infrastructure/runtime/database.test.ts
source_sha256: fe60eb58528ecedfb203adb76c1acc607d8aa4a7678e40f0f872439b70fae54f
context_sha256: 2d8c5762cb7c91cd09bc4124925442635483e746f2114d28729b4d77205ce8ff
generated_at: 2026-12-14T09:13:28.861356+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/database.test.ts

## Purpose
Unit tests for `src/infrastructure/runtime/database.ts`. They cover which MongoDB connect failures are permanent (not worth retrying), how the per-query time limit and `autoIndex` are configured, how `start()` and `startJob()` call `mongoose.connect`, and when connection-loss warnings are logged. `mongoose.connect` is mocked throughout, so no real database is used.

## Key elements
- **`isPermanentConnectError`**: `MongoParseError`, `MongoInvalidArgumentError` and `MongoServerError` with code 18 are permanent. `MongoServerSelectionError` is not, so it keeps retrying.
- **Per-query time limit** (`configureMongoose`, `start`, `startJob`):
  - `configureMongoose()` sets the Mongoose global `maxTimeMS`. The default is 5000, and `NODE_MONGO_MAX_TIME_MS` overrides it.
  - `start()` applies the limit before connecting.
  - `startJob()` uses `JOB_MAX_TIME_MS` instead, which is asserted to be over 60 s.
- **`start` behaviour**:
  - A `MongoParseError` fails the boot after one attempt with a "not retrying" error.
  - `connect` is called with `{ monitorCommands: true }`.
  - `observeDatabaseCommands` is called with the Mongoose connection once connected.
- **Server-selection timeout**:
  - `start(undefined, 5000)` adds `serverSelectionTimeoutMS` to the connect options.
  - `startJob()` passes none.
  - The option is skipped when `NODE_DB_URI` already sets `serverSelectionTimeoutMS`, in single-host or multi-host form and in any letter case.
  - It is still added when the URI has only other options, such as `replicaSet`.
- **`autoIndex`**: `autoIndex` is set to `false` on Mongoose before connect when `NODE_ENV` is `production` or unset. In `development` there is no `autoIndex` call.
- **Connection loss logging**: an unsolicited `disconnected` event on the Mongoose connection logs the warning `MongoDB connection lost.`. The disconnect caused by `stopDatabase()` logs nothing.

## Relationships
- **`src/infrastructure/runtime/database.ts`**: the module under test. It supplies `JOB_MAX_TIME_MS`, `configureMongoose`, `isPermanentConnectError`, `start`, `startJob` and `stopDatabase`.
- **`src/infrastructure/persistence/command-metrics.ts`**: `observeDatabaseCommands` is mocked out because the mocked `connect` leaves no driver client to observe. The tests only check that it receives the Mongoose connection.
- **`src/infrastructure/adapters/logger.ts`**: the exported `logger` has its `warn` method spied on to check the connection-loss warning.
- **`tests/support/environment.ts`** (imported as `@tests/environment`): `setEnvironment` and `withEnvironmentOverrides` set `NODE_ENV`, `NODE_DB_URI` and `NODE_MONGO_MAX_TIME_MS` for each test.

## Notes
- Some tests call `mockRestore()` by hand at the end. These are the `start` and `autoIndex` blocks, which have no `afterEach` hook. Only the "per-query time limit" and "connection loss logging" blocks use `jest.restoreAllMocks()`.
- Two tests assert inside a `mockImplementation` of `connect`. This checks that `maxTimeMS` and `autoIndex` are set before connecting, not merely at some point during `start()`.
- A comment in the production `autoIndex` test says every cron process shares this guard, not only those that boot through `createApp()`.
