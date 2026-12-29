---
source: tests/support/global-setup.ts
source_sha256: 72cd7b28a7d86bf84e4f5622e71ee31d527c80b6a34bf38bf7071010e5204b8b
context_sha256: e4931260b99c5666e019bd9db7ed08426a493b8508c13fb86dc68a1c1e06fe2d
generated_at: 2026-12-29T06:43:42.304829+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/global-setup.ts

## Purpose
Jest `globalSetup` for the test suite. Once per jest instance, before any worker starts, it starts the single in-memory Mongo server for the run and claims per-instance (pid-named) directories for Mongo data and for the file sandbox. Ownership by pid replaces detection of stray directories, which avoids piling up ~200 MB `mongodb-memory-server` dbpaths in system temp when workers are SIGKILLed.

## Key elements
- `TestGlobals` (interface): types the `globalThis` channel. `__testMongoServer?: EphemeralMongo` carries the server handle to global teardown. `process.env` can't carry it because it holds strings only.
- `TEST_TMP_ROOT`: base for all instance directories. It is `NODE_TEST_TMP_BASE` if set and non-blank, otherwise `<repo>/tmp/test`.
- `instanceDataRoot()`: returns `TEST_TMP_ROOT/mongo/<pid>`, this instance's Mongo data root.
- `instanceFilesRoot()`: returns `TEST_TMP_ROOT/files/<pid>`, this instance's file sandbox root.
- `sweepDeadInstances(mongoRoot)` (internal): lists the sibling directory and removes entries whose names are all digits, are not the current pid, and whose pid is no longer alive. Errors are swallowed.
- `claimInstanceRoot(root)` (internal): sweeps dead siblings, deletes any existing `root`, recreates it empty, and returns it.
- `globalSetup` (default export), in order:
  1. Defaults `NODE_PSEUDONYM_KEY` to a test value, because `logger.ts` is on the import chain and `setup-environment` has not run.
  2. Claims the files root and publishes it in `process.env[FILE_SANDBOX_ROOT_VARIABLE]`.
  3. Claims the data root and sets `NODE_TEST_MONGO_ROOT`.
  4. Creates `<root>/server` as the dbPath.
  5. Calls `startEphemeralMongo({ dbPath, startInProcess: startInProcessMongod })`.
  6. Sets `NODE_TEST_MONGO_URI` and stores the server on `globalThis.__testMongoServer`.

## Relationships
- `file-sandbox.ts`: supplies `FILE_SANDBOX_ROOT_VARIABLE`, the env var under which the claimed files root is published for the sandbox that redirects test writes.
- `process-alive.ts`: supplies `isProcessAlive`, which the sweep uses to decide whether a pid-named directory is stale.
- `global-teardown.ts`: runs in the same process. It reads `globalThis.__testMongoServer` (typed by `TestGlobals`) to stop the server. It also deletes the instance's own directory, per the doc comments' references to `globalTeardown`.
- `../../scenarios/support/ephemeral-mongo` and `ephemeral-mongod`: provide `startEphemeralMongo` and `startInProcessMongod`, which start the server.

## Notes
- Imports use relative paths, not the `@infrastructure`/`@tests` aliases used elsewhere in this directory. `globalSetup` loads outside jest's `moduleNameMapper`, so aliases would fail at runtime.
- The sweep exists because Stryker SIGKILLs old jest instances, so teardown never runs. The comments report 212 leftover directories (71 GB) in one run, measured 2026-08-14.
- Recovery after a killed instance is `rm -rf tmp/test`. `scripts/mutation/stryker-run.ts` clears it first.
- The scope is `tmp/test/`, not `tmp/`, so Stryker's incremental cache in `tmp/reports/` is untouched.
- If `NODE_TEST_MONGO_URI` is already set, `startEphemeralMongo` skips starting a server. The `dbPath` is still created.
