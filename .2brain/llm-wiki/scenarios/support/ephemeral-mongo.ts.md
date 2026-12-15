---
source: scenarios/support/ephemeral-mongo.ts
source_sha256: a756b88aea97b5fba196af5b76259f746a0cd4c65db3e135cd113b82c138580b
context_sha256: ee43795b450caad96df442bd0ab30fae13148beea9fb3488ffe86590966abd28
generated_at: 2026-12-14T09:54:08.973215+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/support/ephemeral-mongo.ts

## Purpose
Decides where a test suite or the demo profile gets its Mongo from. It only does the branching: use an external database if `NODE_TEST_MONGO_URI` is set, otherwise start an in-process `mongod` through a caller-supplied starter. It mirrors `startRedis()` in `tests/replicas/support/redis.ts` (env var first, local fallback second).

## Key elements
- `EphemeralMongo` (interface): `{ uri, stop }`. `uri` is the connection string, and `stop()` shuts the server down and removes its data.
- `startEphemeralMongo({ dbPath?, startInProcess })`: resolves an `EphemeralMongo`.
  - If `NODE_TEST_MONGO_URI` is set (trimmed, non-empty), it logs and returns that URI with a no-op `stop`. `startInProcess` is never called.
  - Otherwise it calls `usePreinstalledBinary()`, logs, and returns `startInProcess(dbPath)`.
- `usePreinstalledBinary()` (private): if `MONGOMS_SYSTEM_BINARY` names a file that exists, it sets `MONGOMS_SYSTEM_BINARY_VERSION_CHECK=false` and `MONGOMS_MD5_CHECK=false`. This lets `mongodb-memory-server` skip its ~100 MB download. It does nothing otherwise.

## Relationships
- `scenarios/support/ephemeral-mongod.ts`: provides `startInProcessMongod`, the real implementation of `startInProcess`. This file does not import it.
- `scenarios/run-server.ts`, `tests/support/global-setup.ts` and `tests/replicas/support/copies.ts`: callers. Each passes `startInProcessMongod` itself.
- `tests/unit/scenarios/ephemeral-mongo.test.ts`: passes a fake `startInProcess`.
- `src/infrastructure/adapters/logger.ts`: source of the `logger` used for the `[mongo]` info messages.
- `tests/integration/mongo-down-fails-fast.test.ts`: listed as a graph neighbor. Nothing in this file shows how the two interact.

## Notes
- `startInProcess` has no default. A default would require a static import of `./ephemeral-mongod`. The `unit-layer-stays-database-free` dependency-cruiser rule is reachability-based, so that import would pull `mongodb-memory-server` into the unit test's graph.
- The logger is imported by relative path, not the `@infrastructure` alias. `global-setup.ts` is loaded outside jest's module resolution, so `moduleNameMapper` doesn't apply there. The alias would pass `tsc` and `eslint` but fail at runtime.
- `usePreinstalledBinary()` must run in the same process as `startInProcess`, and before it, or the library reads the env vars too late.
- The caller owns the lifecycle of `dbPath`.
- There is deliberately no container-per-run branch, because it would make a container engine mandatory to run a test.
- If no binary is pre-installed, the library downloads one or reuses a copy cached under `MONGOMS_DOWNLOAD_DIR`. The `dev` stage of `docker/Dockerfile` bakes that cache at build time.
