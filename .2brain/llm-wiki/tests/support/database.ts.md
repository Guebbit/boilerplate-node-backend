---
source: tests/support/database.ts
source_sha256: 2b5099c2833093c5b48d4035952a72af49e1e7f2cc53b7d6e95d3609510c9cd7
context_sha256: e5697bbbb881d21a34862b68b6c6ff2e90df6103e2ce6c66403f9b8f86d2ee4a
generated_at: 2026-12-14T13:25:29.748914+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/database.ts

## Purpose
Jest test helper that connects each test file to a single shared in-memory MongoDB server and gives it its own isolated database. Sharing one server avoids spawning and killing a `mongod` per test file (and per Stryker mutant), which previously left large amounts of stranded `dbpath` disk usage.

## Key elements
- `JEST_DRIVER_OPTIONS`: `{ runtimeAdapters: { os } }`. Passes the `os` module to the MongoDB driver. Jest's vm sandbox rejects the driver's dynamic `import('os')`, which would otherwise drop the `driver` field from the handshake. `runtimeAdapters` is `@experimental` in driver 7.9.
- `connect()`:
  - Reads `NODE_TEST_MONGO_URI` and throws a descriptive error if it is unset.
  - Calls `configureMongoose()`.
  - Runs `mongoose.connect` with a unique `test-<8 hex chars>` `dbName`, `JEST_DRIVER_OPTIONS` and `COMMAND_MONITORING`.
  - Calls `observeDatabaseCommands(mongoose.connection)`.
  - Awaits `model.init()` for every registered Mongoose model, so indexes exist before the first test case.
- `disconnect()`: drops this file's database, then closes the connection. The shared server keeps running.
- `clearAll()`: runs `deleteMany({})` on every collection of the current connection. It keeps the database and the connection.

## Relationships
- `@infrastructure/runtime/database` (`src/infrastructure/runtime/database.ts`): supplies `configureMongoose` and `COMMAND_MONITORING`, so tests use the same Mongoose settings and monitoring options as real processes.
- `@infrastructure/persistence/command-metrics` (`src/infrastructure/persistence/command-metrics.ts`): supplies `observeDatabaseCommands`, which is attached to the test connection.
- `tests/support/setup-test-db.ts`: the `setupTestDb()` helper calls `connect` from `beforeAll`, once per test file.
- Test files in `tests/broker/queue-broker.test.ts`, `tests/integration/mongo-down-fails-fast.test.ts`, `tests/integration/scenarios/apply.test.ts` and `tests/integration/scripts/db/index-sync.test.ts` are graph neighbors. They depend on this module, directly or through the setup helper, for Mongo connections and cleanup.

## Notes
- `NODE_TEST_MONGO_URI` is published by a jest `globalSetup` step that starts the shared server. `process.env` carries the URI because jest creates a fresh module registry per file, so a module-level singleton would be recreated for each file. The environment survives that boundary and crosses into worker processes.
- The `model.init()` wait prevents an intermittent race. Mongoose builds indexes in the background, so a unique-index test (`enforces email uniqueness at the database level`) could otherwise insert a duplicate under parallel workers. It only sees models the test file has imported before `beforeAll`.
- Do not import this module outside jest. Without the global setup, `connect()` throws.
- Per the comments, freeing memory between files is handled in `tests/support/test-environment.ts`, not here.
