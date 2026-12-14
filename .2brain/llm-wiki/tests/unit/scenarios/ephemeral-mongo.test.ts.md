---
source: tests/unit/scenarios/ephemeral-mongo.test.ts
source_sha256: a936d0a9bccd801687f5a40b1028969baf012c72e976a5fe1e1af73b77f406ab
context_sha256: 3e3a4b2fed3dbba6ecd47c6ebacf5beecf4454f186f4cdc98ad1dedde82c5021
generated_at: 2026-12-14T09:18:00.383946+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/ephemeral-mongo.test.ts

## Purpose
Unit tests for `startEphemeralMongo`, the resolver that decides how the test suite gets a MongoDB. An external URI wins outright. Otherwise the pre-installed-binary check runs, then control passes to the caller's `startInProcess`. The tests never boot a real `mongodb-memory-server`. Real boots are left to the integration suites.

## Key elements
- `startInProcess`: a `jest.fn()` that resolves to a fake `EphemeralMongo` (`uri: 'mongodb://127.0.0.1:1/ephemeral'`, no-op `stop`). It is cleared in `afterEach`.
- `CLEARED_ENV_KEYS`: `MONGOMS_SYSTEM_BINARY_VERSION_CHECK` and `MONGOMS_MD5_CHECK`. A `beforeEach` unsets both through `setProcessEnvironment`.
- Test cases in `describe('startEphemeralMongo')`:
  - With `NODE_TEST_MONGO_URI` set, the returned `uri` is that value and `startInProcess` is not called.
  - On the external path, `stop()` resolves to `undefined`.
  - When `MONGOMS_SYSTEM_BINARY` points to an existing file (a temp file created and removed in the test), `MONGOMS_SYSTEM_BINARY_VERSION_CHECK` and `MONGOMS_MD5_CHECK` are set to `'false'`, and `startInProcess` is called once.
  - When `MONGOMS_SYSTEM_BINARY` points to a non-existent path, the two vars stay unset.
  - A given `dbPath` is passed through to `startInProcess`.

## Relationships
- `scenarios/support/ephemeral-mongo.ts` (imported via `@scenarios/support/ephemeral-mongo`) provides `startEphemeralMongo` (the code under test) and the `EphemeralMongo` type.
- `tests/support/environment.ts` (imported as `@tests/environment`) provides `setProcessEnvironment`. The tests use it to set or unset `NODE_TEST_MONGO_URI`, `MONGOMS_SYSTEM_BINARY` and the two cleared vars.

## Notes
- The two `CLEARED_ENV_KEYS` are reset in `beforeEach` rather than restored to a captured original. `globalSetup` runs the same binary logic to start the shared real Mongo in the parent process. If `MONGOMS_SYSTEM_BINARY` names a real binary, the vars are already `'false'` when this file loads, and capturing that value as the original would break later cases.
- The reset also keeps each case independent. A mutation run's `enableFindRelatedTests` may run a single case with no earlier `afterEach` having cleaned up.
- Most cases set `NODE_TEST_MONGO_URI` and `MONGOMS_SYSTEM_BINARY` explicitly. The "stop() is a no-op" case sets only `NODE_TEST_MONGO_URI`.
