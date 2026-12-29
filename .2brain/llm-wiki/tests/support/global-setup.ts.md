---
source: tests/support/global-setup.ts
source_sha256: 72cd7b28a7d86bf84e4f5622e71ee31d527c80b6a34bf38bf7071010e5204b8b
context_sha256: e4931260b99c5666e019bd9db7ed08426a493b8508c13fb86dc68a1c1e06fe2d
generated_at: 2026-12-29T05:28:44.269331+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/global-setup.ts

## Purpose
Jest `globalSetup` for the test suite. It runs once per jest instance, before any worker starts. It starts the single in-memory Mongo server for the run and claims per-instance directories for Mongo data and the file sandbox. Each instance owns directories named for its pid, which avoids stranded ~200 MB `mongodb-memory-server` data directories in the system temp when workers are SIGKILLed (e.g. by Stryker).

## Key elements
- `TestGlobals` (interface): types the `globalThis` channel. `__testMongoServer?: EphemeralMongo` is set here and read and stopped by global teardown.
- `TEST_TMP_ROOT`: base for per-instance directories. It is `NODE_TEST_TMP_BASE` if set, otherwise `<repo>/tmp/test`.
- `instanceDataRoot()`: returns `TEST_TMP_ROOT/mongo/<pid>`.
- `instanceFilesRoot()`: returns `TEST_TMP_ROOT/files/<pid>`, the file-sandbox root.
- `sweepDeadInstances(mongoRoot)` (private): deletes sibling directories whose names are all digits, that are not the current pid, and whose pid is no longer alive. Errors are swallowed.
- `claimInstanceRoot(root)` (private): sweeps dead siblings in the parent directory, then removes and recreates `root`. It returns `root`.
- `globalSetup` (default export):
  - Sets `NODE_PSEUDONYM_KEY` to a test value if it is unset.
  - Claims the files root and publishes it in `process.env[FILE_SANDBOX_ROOT_VARIABLE]`.
  - Claims the data root and publishes it in `NODE_TEST_MONGO_ROOT`.
  - Creates `<root>/server` as the `dbPath`.
  - Calls `startEphemeralMongo({ dbPath, startInProcess: startInProcessMongod })`.
  - Publishes the uri in `NODE_TEST_MONGO_URI` and stores the handle on `globalThis.__testMongoServer`.

## Relationships
- `./file-sandbox`: supplies `FILE_SANDBOX_ROOT_VARIABLE`, the env var that carries the claimed files root to workers.
- `./process-alive`: supplies `isProcessAlive`, which `sweepDeadInstances` uses to decide whether a pid-named directory is stale.
- `./global-teardown`: reads `globalThis.__testMongoServer` (typed by `TestGlobals`) to stop the server and deletes this instance's directory. The two run in the same process as separate modules.
- `../../scenarios/support/ephemeral-mongo` and `ephemeral-mongod`: provide `startEphemeralMongo`, `EphemeralMongo` and `startInProcessMongod`.

## Notes
- The imports are relative on purpose. `globalSetup` loads outside jest's `moduleNameMapper`, so the `@infrastructure` and `@tests` aliases that other files in this directory use would fail at jest runtime.
- `process.env` can only carry strings, so the uri and roots travel there for workers. The server handle goes on `globalThis` for teardown.
- If `NODE_TEST_MONGO_URI` is already set, `startEphemeralMongo` skips starting a server.
- `dbPath` must exist before the server starts.
- A SIGKILLed instance leaves its directory under the gitignored `tmp/test/`. The sweep removes it on the next start, and `rm -rf tmp/test` is the full manual recovery. The scope is `tmp/test/` rather than all of `tmp/`, so Stryker's incremental cache in `tmp/reports/` is untouched.
