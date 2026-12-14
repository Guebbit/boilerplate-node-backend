---
source: tests/support/global-setup.ts
source_sha256: 72cd7b28a7d86bf84e4f5622e71ee31d527c80b6a34bf38bf7071010e5204b8b
context_sha256: ca8299e7b9b4643ceacebb8142ee87039c0d07563d1d7f4d207764edf150b1bc
generated_at: 2026-12-14T08:48:06.014379+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/global-setup.ts

## Purpose

Jest `globalSetup` module. Once per jest instance, before any worker starts, it starts one in-memory Mongo server shared by the whole run and claims a per-instance file sandbox root. Everything lives under a pid-named directory in the gitignored `tmp/test/`, so killed instances (e.g. by Stryker) don't strand ~200 MB of Mongo data in the system temp.

## Key elements

- `default export globalSetup` — the setup function. It:
  - defaults `NODE_PSEUDONYM_KEY` if unset;
  - claims the files root and publishes it as `process.env[FILE_SANDBOX_ROOT_VARIABLE]`;
  - claims the data root and publishes it as `NODE_TEST_MONGO_ROOT`;
  - creates `<root>/server` as the `dbPath`;
  - calls `startEphemeralMongo` with `startInProcessMongod`;
  - sets `NODE_TEST_MONGO_URI` and stores the server handle on `globalThis.__testMongoServer`.
- `TestGlobals` — interface typing `globalThis.__testMongoServer?: EphemeralMongo`, the handle passed to global teardown.
- `TEST_TMP_ROOT` — `NODE_TEST_TMP_BASE` (trimmed) if set, otherwise `<repo>/tmp/test`.
- `instanceDataRoot()` — `TEST_TMP_ROOT/mongo/<pid>`.
- `instanceFilesRoot()` — `TEST_TMP_ROOT/files/<pid>`.
- `sweepDeadInstances(mongoRoot)` (private) — deletes numeric-named sibling directories whose pid is not the current one and is no longer alive. Errors are swallowed.
- `claimInstanceRoot(root)` (private) — sweeps dead siblings, removes any existing `root`, recreates it empty, and returns it.

## Relationships

- `scenarios/support/ephemeral-mongo.ts` — provides `startEphemeralMongo` and the `EphemeralMongo` type. When `NODE_TEST_MONGO_URI` is already set, it skips starting a server.
- `scenarios/support/ephemeral-mongod.ts` — provides `startInProcessMongod`, passed as `startInProcess`.
- `tests/support/file-sandbox.ts` — provides `FILE_SANDBOX_ROOT_VARIABLE`, the env var under which the files root is published. The comments say the sandbox redirects each test file's writes beneath it.
- `tests/support/process-alive.ts` — provides `isProcessAlive`, used by the sweep to decide whether a pid directory is stale.
- `tests/support/global-teardown.ts` — reads `globalThis.__testMongoServer` and stops it. It is referenced in the comments as the place that deletes this instance's own directory.

## Notes

- Imports are relative on purpose. `globalSetup` runs outside jest's `moduleNameMapper`, so the `@infrastructure`/`@tests` aliases would fail at runtime.
- `globalThis` carries the server handle because `process.env` can only hold strings. The URI and roots go through `process.env` so workers can read them.
- A SIGKILLed instance leaves its directory in `tmp/test/`. The next instance's sweep removes it, and `scripts/mutation/stryker-run.ts` clears the directory first. `rm -rf tmp/test` is the manual recovery.
- The sweep is scoped to `tmp/test/`, not `tmp/`, so Stryker's incremental cache in `tmp/reports/` is never touched.
