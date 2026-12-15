---
source: scenarios/support/ephemeral-mongod.ts
source_sha256: 451f210f7e357df2047d7ed2228e91bff3877e4c70a0e19f713540bd68ece3f9
context_sha256: db264a0923ec54c663fb177db64c2a0a0bb74159fcd9ed4dd8d633ac23ff5cd8
generated_at: 2026-12-14T09:54:22.155511+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/ephemeral-mongod.ts

## Purpose
Actually starts an in-process `mongod` for `startEphemeralMongo` (`scenarios/support/ephemeral-mongo.ts`). It lives outside `src/` because `mongodb-memory-server` is a devDependency and the `not-to-dev-dep` rule bars `src/` from importing one. One copy serves `run-server.ts`, `tests/support/global-setup.ts` and `tests/replicas/support/copies.ts`.

## Key elements
- `startInProcessMongod(databasePath)`: exported. Starts a single-member `MongoMemoryReplSet` and resolves to an `EphemeralMongo` (`uri`, `stop()`). `databasePath` sets the member's data directory. When it is `undefined`, the library picks a temp directory.
  - The replica set is used because a standalone `mongod` refuses `startTransaction()`. It uses `count: 1` and an explicit `wiredTiger` storage engine.
  - `heartbeatIntervalMillis: 250` is set because the library hard-codes a 500 ms election timeout. Server 9.0 refuses that paired with the default 2000 ms heartbeat.
  - Retries `create()` once if the error message includes `already in use`. This covers the race where the library picks a free port, closes it, and another process takes it before `mongod` starts.
  - Races creation (including the retry) against a 120 s timeout (`CREATE_SERVER_TIMEOUT_MS`). Timeout rejects with a message pointing at a stale lock file in the library's binaries cache directory.
  - On any failure it logs via `logger.error` and calls `process.exit(1)`. It does not reject. The timer is cleared in `.finally`.
- `toEphemeralMongo` (internal): maps a `MongoMemoryReplSet` to the `EphemeralMongo` shape, using `getUri()` and a `stop()` that resolves to `undefined`.

## Relationships
- `scenarios/support/ephemeral-mongo.ts`: supplies the `EphemeralMongo` type this file returns.
- `src/infrastructure/adapters/logger.ts`: provides `logger`, used to report start-up failure.
- `scenarios/run-server.ts`, `tests/support/global-setup.ts`, `tests/replicas/support/copies.ts`: callers sharing this implementation.
- `tests/integration/ephemeral-mongod.test.ts` and `tests/integration/mongo-down-fails-fast.test.ts`: integration tests in the same area.

## Notes
- The logger import is deliberately relative rather than the `@infrastructure` alias. `global-setup.ts` is loaded by jest outside normal module resolution, so `moduleNameMapper` does not apply. The alias would pass `tsc`/`eslint` and then fail at runtime.
- The 120 s timeout targets a stall, not a slow download. The library's machine-wide lock on its binaries cache directory has no timeout. If it was left by a killed process whose pid was later reused, the wait never ends and prints nothing.
- Failure terminates the whole process, so callers never see a rejected promise.
