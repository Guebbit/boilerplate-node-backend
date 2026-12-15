---
source: tests/unit/scenarios/ephemeral-mongo.test.ts
source_sha256: a936d0a9bccd801687f5a40b1028969baf012c72e976a5fe1e1af73b77f406ab
context_sha256: 3e3a4b2fed3dbba6ecd47c6ebacf5beecf4454f186f4cdc98ad1dedde82c5021
generated_at: 2026-12-14T14:03:02.941443+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/ephemeral-mongo.test.ts

## Purpose
Unit tests for `startEphemeralMongo`, the resolver that picks how the test Mongo is provided. An external URI wins outright. Otherwise a pre-installed-binary check runs, and then the caller's `startInProcess` is invoked. `startInProcess` is a `jest.fn()` stub here. A real `mongodb-memory-server` boot is left to the integration suites, per the file header.

## Key elements
- `startInProcess`: a `jest.fn` that resolves to `{ uri: 'mongodb://127.0.0.1:1/ephemeral', stop }`. It is cleared with `mockClear()` after each test.
- `CLEARED_ENV_KEYS`: `MONGOMS_SYSTEM_BINARY_VERSION_CHECK` and `MONGOMS_MD5_CHECK`. A `beforeEach` unsets both through `setProcessEnvironment`.
- Test cases in `describe('startEphemeralMongo')`:
  - With `NODE_TEST_MONGO_URI` set, the returned `uri` is that value and `startInProcess` is never called.
  - On the external path, `stop()` resolves to `undefined`.
  - If `MONGOMS_SYSTEM_BINARY` points to a real file (a temp file created and removed in `finally`), the version-check and MD5-check vars are set to `'false'`. `startInProcess` is called exactly once.
  - If `MONGOMS_SYSTEM_BINARY` points to a non-existent path, the two skip vars stay `undefined`.
  - A given `dbPath` is passed through to `startInProcess`.

## Relationships
- `@scenarios/support/ephemeral-mongo` (`scenarios/support/ephemeral-mongo.ts`): provides `startEphemeralMongo` and the `EphemeralMongo` type, which are what this file tests.
- `@tests/environment` (`tests/support/environment.ts`): provides `setProcessEnvironment`, used to set and unset env vars such as `NODE_TEST_MONGO_URI`, `MONGOMS_SYSTEM_BINARY` and the two cleared keys.

## Notes
- The two `CLEARED_ENV_KEYS` are always reset before each case rather than captured and restored. `globalSetup` runs the same binary logic to boot the shared real Mongo in the parent process. If `MONGOMS_SYSTEM_BINARY` names a real binary, those vars are already `'false'` when this file loads, and capturing that as the "original" would corrupt later cases.
- The `beforeEach` reset keeps each case independent of run order. This matters because a mutation run's `enableFindRelatedTests` can run a single case alone.
- Each test sets its own `NODE_TEST_MONGO_URI` and `MONGOMS_SYSTEM_BINARY` state explicitly. The "stop() is a no-op" test sets only `NODE_TEST_MONGO_URI` and does not unset `MONGOMS_SYSTEM_BINARY`.
