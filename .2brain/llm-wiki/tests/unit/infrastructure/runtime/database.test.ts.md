---
source: tests/unit/infrastructure/runtime/database.test.ts
source_sha256: fe60eb58528ecedfb203adb76c1acc607d8aa4a7678e40f0f872439b70fae54f
context_sha256: 2d8c5762cb7c91cd09bc4124925442635483e746f2114d28729b4d77205ce8ff
generated_at: 2026-12-14T13:57:24.863302+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/database.test.ts

## Purpose
Unit tests for `src/infrastructure/runtime/database.ts`. They cover which Mongo connect failures are treated as permanent, how Mongoose globals (`maxTimeMS`, `autoIndex`) are set, how `start()` and `startJob()` call `mongoose.connect`, and when a lost connection is logged. `mongoose.connect` and `disconnect` are mocked, so no real database is used.

## Key elements
- **`isPermanentConnectError` tests**
  - `MongoParseError`, `MongoInvalidArgumentError` and `MongoServerError` with code 18 (refused credentials) are permanent, so there is no retry.
  - `MongoServerSelectionError` is not permanent, so retries continue.
- **Per-query time limit tests**
  - `configureMongoose()` sets the Mongoose global `maxTimeMS`. The default is 5000, and `NODE_MONGO_MAX_TIME_MS` overrides it.
  - `start()` sets it before `connect` is called.
  - `startJob()` uses `JOB_MAX_TIME_MS` instead. The test asserts that value is above 60 s.
- **`start` tests**
  - A `MongoParseError` makes `start()` reject with `/not retrying/` after a single `connect` call.
  - After connecting, `connect` is called with `monitorCommands: true`, and `observeDatabaseCommands(mongoose.connection)` is invoked.
  - **`serverSelectionTimeoutMS`**
    - It is added when `start` gets a second argument.
    - It is omitted when none is given, as with `startJob()`.
    - It is omitted when `NODE_DB_URI` already sets it, in single-host or multi-host form and in any letter case.
    - It is still added when the URI carries only other options.
  - **`autoIndex`**
    - `autoIndex` is set to `false` before connecting when `NODE_ENV` is `production` or unset.
    - It is left alone when `NODE_ENV` is `development`.
- **Connection loss logging test**
  - An unrequested `disconnected` event logs a `'MongoDB connection lost.'` warning.
  - A disconnect caused by `stopDatabase()` does not log.

## Relationships
- Tests `start`, `startJob`, `stopDatabase`, `configureMongoose`, `isPermanentConnectError` and `JOB_MAX_TIME_MS` from `src/infrastructure/runtime/database.ts`.
- Replaces `observeDatabaseCommands` from `src/infrastructure/persistence/command-metrics.ts` with a Jest mock. The mocked `connect` leaves no driver client for the real observer to listen to.
- Imports `logger` from `src/infrastructure/adapters/logger.ts` and spies on its `warn` method to check the connection-loss warning.
- Uses `setEnvironment` and `withEnvironmentOverrides` from the `@tests/environment` alias, which corresponds to `tests/support/environment.ts`. They set `NODE_ENV`, `NODE_DB_URI` and `NODE_MONGO_MAX_TIME_MS`.

## Notes
- Mock cleanup is inconsistent. Some suites use `afterEach(jest.restoreAllMocks)`. The `start` tests call `mockRestore()` by hand at the end of each test.
- The `autoIndex` production test asserts inside the `connect` mock, because connect time is when an index would be built. Its comment says every cron process shares this guard, not only those booting through `createApp()`'s `boot`.
- `connection loss logging` tests emit `disconnected` directly on `mongoose.connection`.
