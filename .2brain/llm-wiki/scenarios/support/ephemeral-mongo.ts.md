---
source: scenarios/support/ephemeral-mongo.ts
source_sha256: a756b88aea97b5fba196af5b76259f746a0cd4c65db3e135cd113b82c138580b
context_sha256: ee43795b450caad96df442bd0ab30fae13148beea9fb3488ffe86590966abd28
generated_at: 2026-12-14T07:05:27.571138+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/ephemeral-mongo.ts

## Purpose
Decides where a test suite or the demo profile gets its MongoDB: an externally provided server if one is configured, otherwise an in-process `mongod`. It contains only the branching logic. Actually starting a `mongod` is left to the caller, who supplies the starter function. It mirrors `startRedis()` in `tests/replicas/support/redis.ts` (env var first, local fallback second).

## Key elements
- `EphemeralMongo` (interface): `{ uri, stop }`. `uri` is the connection string, and `stop()` shuts the server down and removes its data.
- `startEphemeralMongo({ dbPath?, startInProcess })`: resolves an `EphemeralMongo`.
  - If `NODE_TEST_MONGO_URI` is set (after trimming), it logs `[mongo] external` and returns that URI with a no-op `stop`. `startInProcess` is not called.
  - Otherwise it calls `usePreinstalledBinary()`, logs `[mongo] ephemeral`, and delegates to `startInProcess(dbPath)`.
- `usePreinstalledBinary()` (private): if `MONGOMS_SYSTEM_BINARY` is set and the file exists, it sets `MONGOMS_SYSTEM_BINARY_VERSION_CHECK=false` and `MONGOMS_MD5_CHECK=false`. `mongodb-memory-server` then uses that binary instead of downloading its own. Otherwise it does nothing.

## Relationships
- `scenarios/support/ephemeral-mongod.ts`: provides `startInProcessMongod`, the real implementation of `startInProcess`. This file does not import it.
- `scenarios/run-server.ts`, `tests/support/global-setup.ts` and `tests/replicas/support/copies.ts`: callers. Each passes `startInProcessMongod` as `startInProcess`.
- `tests/unit/scenarios/ephemeral-mongo.test.ts`: calls it with a fake `startInProcess`.
- `src/infrastructure/adapters/logger.ts`: source of the `logger` used for the two `[mongo]` log lines.
- `tests/integration/mongo-down-fails-fast.test.ts`: listed as a graph neighbor. Nothing in this file shows how the two interact.

## Notes
- `startInProcess` deliberately has no default. A static import of `./ephemeral-mongod` would pull `mongodb-memory-server` into the unit test's dependency graph. That would break the reachability-based `unit-layer-stays-database-free` rule in `.dependency-cruiser.cjs`.
- The logger is imported by relative path, not the `@infrastructure` alias. `tests/support/global-setup.ts` is loaded outside jest's module resolution, so `moduleNameMapper` does not apply there. The alias would pass `tsc` and `eslint` but fail at runtime.
- `usePreinstalledBinary` only sets env vars. It must run in the same process as `startInProcess` and before it, or the library reads the variables too late.
- With `NODE_TEST_MONGO_URI` set, `dbPath` is ignored. On the in-process path the caller owns the `dbPath` directory's lifecycle.
- There is no container-per-run branch, by design. It would make a container engine mandatory to run a test.
