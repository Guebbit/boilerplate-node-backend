---
source: tests/support/database.ts
source_sha256: 2b5099c2833093c5b48d4035952a72af49e1e7f2cc53b7d6e95d3609510c9cd7
context_sha256: e5697bbbb881d21a34862b68b6c6ff2e90df6103e2ce6c66403f9b8f86d2ee4a
generated_at: 2026-12-19T04:44:35.446210+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/database.ts

## Purpose
Jest test helper that connects each test file to a single shared in-memory MongoDB, using a per-file database name. It exists so suites don't each spawn and kill their own `mongod`. That cost is large per file, and under Stryker mutation testing it also strands tens of GB of `dbpath` directories when workers are killed.

## Key elements
- **`JEST_DRIVER_OPTIONS`**: `{ runtimeAdapters: { os } }`. It passes the `os` module to the MongoDB driver. Driver >= 7.6 loads `os` with a dynamic `import()` that jest's vm sandbox rejects, which would drop the `driver` field from the handshake. `runtimeAdapters` is marked `@experimental` in driver 7.9.
- **`connect()`**:
  - Reads `NODE_TEST_MONGO_URI` and throws a descriptive error if it is unset.
  - Calls `configureMongoose()`.
  - Runs `mongoose.connect` with a unique `dbName` (`test-<8 chars of a UUID>`), `JEST_DRIVER_OPTIONS` and `COMMAND_MONITORING`.
  - Calls `observeDatabaseCommands(mongoose.connection)`.
  - Awaits `model.init()` for every registered model, so indexes are built before the first test case runs.
- **`disconnect()`**: drops this file's database and closes the connection. The shared server keeps running.
- **`clearAll()`**: runs `deleteMany({})` on every collection of the current connection. It neither drops the database nor closes the connection.

## Relationships
- `src/infrastructure/runtime/database.ts`: supplies `configureMongoose` and `COMMAND_MONITORING`. These apply the same Mongoose settings and monitoring options that real processes use.
- `src/infrastructure/persistence/command-metrics.ts`: supplies `observeDatabaseCommands`, which is attached to the test connection.
- `tests/support/setup-test-db.ts`: its `setupTestDb()` calls `connect` from `beforeAll`, once per test file. It presumably also uses `clearAll` and `disconnect` for per-case and teardown cleanup.
- `tests/broker/queue-broker.test.ts`, `tests/integration/mongo-down-fails-fast.test.ts`, `tests/integration/scenarios/apply.test.ts` and `tests/integration/scripts/db/index-sync.test.ts` are listed as dependency neighbors. They use this helper or its exports. The file content doesn't show how.

## Notes
- Don't import this module outside jest. A jest `globalSetup` (wired in `jest.config.js`) starts the shared server and publishes `NODE_TEST_MONGO_URI`, so the variable is only set when jest runs.
- `process.env` is the channel for sharing the URI. Jest gives each file a fresh module registry, so a module-level singleton would be re-created per file.
- The `model.init()` wait avoids an intermittent race. Mongoose builds indexes in the background, so a unique-index test such as "enforces email uniqueness at the database level" could insert a duplicate under parallel workers. Models must be imported before `beforeAll` runs for this wait to cover them.
- Memory staying flat across files depends on freeing each file when it ends (`tests/support/test-environment.ts`), not on this module.
