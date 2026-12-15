---
source: tests/support/global-setup.ts
source_sha256: 72cd7b28a7d86bf84e4f5622e71ee31d527c80b6a34bf38bf7071010e5204b8b
context_sha256: ca8299e7b9b4643ceacebb8142ee87039c0d07563d1d7f4d207764edf150b1bc
generated_at: 2026-12-14T13:26:50.114407+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/global-setup.ts

## Purpose
Jest `globalSetup` for the test suite. It runs once per jest instance in the main process, before any worker starts. It claims per-instance temp directories, sweeps leftovers from dead instances, starts the one in-memory Mongo server for the run, and publishes the connection details for workers and teardown.

## Key elements
- **`TestGlobals`** (interface): types the `globalThis` channel. `__testMongoServer?: EphemeralMongo` holds the server handle for global teardown.
- **`TEST_TMP_ROOT`**: base directory for per-instance data. It is `NODE_TEST_TMP_BASE` if set and non-blank, otherwise `<repo>/tmp/test`.
- **`instanceDataRoot()`**: `TEST_TMP_ROOT/mongo/<pid>`, holding this instance's Mongo data.
- **`instanceFilesRoot()`**: `TEST_TMP_ROOT/files/<pid>`, the root of the file sandbox.
- **`sweepDeadInstances(mongoRoot)`** (private): removes sibling directories whose all-digit names are pids that are not the current pid and are no longer alive. Errors are swallowed.
- **`claimInstanceRoot(root)`** (private): sweeps dead siblings, then deletes and recreates `root` so it is fresh and empty, and returns it.
- **`globalSetup`** (default export): the setup routine itself. It does the following:
  1. Defaults `NODE_PSEUDONYM_KEY` if unset.
  2. Claims the files root and sets `FILE_SANDBOX_ROOT_VARIABLE`.
  3. Claims the data root and sets `NODE_TEST_MONGO_ROOT`.
  4. Creates `<root>/server` as the `dbPath`.
  5. Calls `startEphemeralMongo({ dbPath, startInProcess: startInProcessMongod })`.
  6. Sets `NODE_TEST_MONGO_URI` and stores the server on `globalThis.__testMongoServer`.

## Relationships
- `scenarios/support/ephemeral-mongo.ts`: provides `startEphemeralMongo` and the `EphemeralMongo` type. Per the file's comment, it skips starting a server when `NODE_TEST_MONGO_URI` is already set.
- `scenarios/support/ephemeral-mongod.ts`: provides `startInProcessMongod`, passed as the `startInProcess` option.
- `tests/support/file-sandbox.ts`: provides `FILE_SANDBOX_ROOT_VARIABLE`, the env var under which the files root is published. `instanceFilesRoot` is documented as that sandbox's root.
- `tests/support/global-teardown.ts`: reads `globalThis.__testMongoServer` and stops it. It is the `globalTeardown` that deletes this instance's own directory.
- `tests/support/process-alive.ts`: provides `isProcessAlive(pid)`, used by the sweep to decide whether a pid-named directory is stale.

## Notes
- Imports are **relative**, not the `@infrastructure`/`@tests` aliases used elsewhere. `globalSetup` loads outside jest's `moduleNameMapper`, so aliases would fail at jest runtime.
- `globalThis` carries the server handle because `process.env` can only hold strings. The URI and roots go through `process.env` so workers can read them.
- The pid-named directories exist because `mongodb-memory-server` defaults to a ~201 MB temp `dbpath` that only `stop()` removes. SIGKILLed workers (for example from Stryker) never reach `stop()`, and those directories fill `/tmp`.
- A SIGKILLed instance leaves its directory in the gitignored `tmp/test/`. Stryker's entry point clears it, and `rm -rf tmp/test` is the manual recovery.
- The sweep covers only `tmp/test/`, not all of `tmp/`, so it never touches `tmp/reports/` (Stryker's incremental cache).
- `NODE_PSEUDONYM_KEY` is defaulted because the logger is on the import chain and has no built-in fallback. `setup-environment` has not run in this process.
- `dbPath` must exist before the server starts, because mongodb-memory-server reads it first.
