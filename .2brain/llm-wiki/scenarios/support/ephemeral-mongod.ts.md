---
source: scenarios/support/ephemeral-mongod.ts
source_sha256: 451f210f7e357df2047d7ed2228e91bff3877e4c70a0e19f713540bd68ece3f9
context_sha256: db264a0923ec54c663fb177db64c2a0a0bb74159fcd9ed4dd8d633ac23ff5cd8
generated_at: 2026-12-14T07:05:40.426444+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/ephemeral-mongod.ts

## Purpose
Actually starts an in-process `mongod` for `startEphemeralMongo` (`./ephemeral-mongo.ts`). It lives outside `src/` because `mongodb-memory-server` is a devDependency and the `not-to-dev-dep` rule bars `src/` from importing one. One copy serves `scenarios/run-server.ts`, `tests/support/global-setup.ts` and `tests/replicas/support/copies.ts`.

## Key elements
- `startInProcessMongod(databasePath: string | undefined): Promise<EphemeralMongo>` is the only export.
  - It starts a single-member `MongoMemoryReplSet` (`count: 1`, `storageEngine: 'wiredTiger'`). A replica set is needed because a standalone `mongod` refuses `startTransaction()`.
  - `databasePath` becomes the member's `dbPath`. When it is omitted, the library picks a temp directory.
  - It sets `configSettings.heartbeatIntervalMillis: 250`. The library hard-codes a 500 ms election timeout, and server 9.0 refuses that against the default 2000 ms heartbeat.
  - It retries `create()` once if the error message includes `already in use`. The library picks a free port, closes it, then starts `mongod` on it, so another process can take the port in between.
  - It races the creation against a 120 s timeout (`CREATE_SERVER_TIMEOUT_MS`). The timeout error points to a stale lock file in the library's machine-wide binary cache directory.
  - On any failure it logs `Ephemeral mongod failed to start.` via `logger.error` and calls `process.exit(1)`. The timer is cleared in `finally`.
- `toEphemeralMongo` (private) maps the replica set to `{ uri: server.getUri(), stop }`, where `stop` resolves to `undefined`.

## Relationships
- Implements the `EphemeralMongo` type imported from `./ephemeral-mongo`.
- Called by `scenarios/run-server.ts`, `tests/support/global-setup.ts` and `tests/replicas/support/copies.ts`.
- Uses `logger` from `src/infrastructure/adapters/logger.ts`.
- Exercised by `tests/integration/ephemeral-mongod.test.ts` and `tests/integration/mongo-down-fails-fast.test.ts`.

## Notes
- The logger import is relative, not the `@infrastructure` alias. `global-setup.ts` is loaded by jest outside its normal module resolution, so `moduleNameMapper` does not apply. An alias would pass `tsc` and `eslint` but fail at runtime.
- The timeout guards against a `mongodb-memory-server` lock on its machine-wide binary cache directory. That lock waits indefinitely on a pid from the lock file, so if the process was killed and its pid reused, the wait never ends and prints nothing.
- Failure calls `process.exit(1)` rather than rejecting, so callers never see a rejected promise from startup errors.
- The timeout does not stop the underlying `create()`; it only rejects the race.
