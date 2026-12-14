---
source: tests/support/database.ts
generated_at: 2026-12-14T08:46:55.369589+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/database.ts

## Purpose
Jest test helper that connects each test file to a single shared in-memory MongoDB server, giving every file its own uniquely named database. It exists so suites (and every Stryker mutant run) don't each spawn and kill their own `mongod`, which cost process count and stranded large amounts of disk when workers were killed.

## Key elements
- `JEST_DRIVER_OPTIONS`: `{ runtimeAdapters: { os } }`. It passes the `os` module to the MongoDB driver (>= 7.6) because jest's vm sandbox rejects the driver's dynamic `import('os')`. Without it, the handshake would go out without its `driver` field. `runtimeAdapters` is marked `@experimental` in driver 7.9.
- `connect()`:
  - Reads `NODE_TEST_MONGO_URI` and throws a descriptive error if it is unset.
  - Calls `configureMongoose()`.
  - Runs `mongoose.connect` with a `test-<8-char uuid>` `dbName`, `JEST_DRIVER_OPTIONS` and `COMMAND_MONITORING`.
  - Calls `observeDatabaseCommands(mongoose.connection)`.
  - Awaits `model.init()` for every registered model so indexes exist before the first case.
- `disconnect()`: drops this file's database and closes the connection. The shared server keeps running.
- `clearAll()`: runs `deleteMany({})` on every collection in turn, keeping the database and connection.

## Relationships
- `src/infrastructure/runtime/database.ts`: supplies `configureMongoose` (the same Mongoose settings real processes get via `start()`) and `COMMAND_MONITORING` connect options.
- `src/infrastructure/persistence/command-metrics.ts`: supplies `observeDatabaseCommands`, attached to the test connection.
- `tests/support/setup-test-db.ts`: per the comments, `setupTestDb()` calls `connect` from `beforeAll`, once per test file. The comments also say `tests/support/test-environment.ts` frees each file when it ends, which keeps memory flat.
- Test suites (`tests/broker/queue-broker.test.ts`, `tests/integration/scenarios/apply.test.ts`, `tests/integration/scripts/db/index-sync.test.ts`, `tests/integration/mongo-down-fails-fast.test.ts`): graph neighbors that depend on this module, though the file content doesn't show how each uses it.
- The comments say `tests/support/global-setup.ts` starts the shared server and publishes `NODE_TEST_MONGO_URI`, which `connect` reads.

## Notes
- Don't import this module outside jest. `NODE_TEST_MONGO_URI` is only set when jest runs with `globalSetup` wired up in `jest.config.js`.
- `process.env` carries the URI because jest gives each file a fresh module registry, so a module-level singleton would be re-created per file. The environment also crosses into worker processes.
- The `model.init()` wait is a race fix. Mongoose builds indexes in the background, and connecting to an already-running server is so fast that a unique-index test (`enforces email uniqueness at the database level`) could intermittently insert a duplicate under parallel workers. Models are registered when the test file imports them, before `beforeAll`, so `connect` sees all of them.
- Isolation: per-file database name, `clearAll` between cases, `disconnect` drops the database at the end.
