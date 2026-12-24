---
source: src/modules/admin-key/tests/integration/admin-key.test.ts
source_sha256: 0ddf61c3420cd04f252350807738b0f19715a6da6973a1a989d72b656cf6d207
context_sha256: e12471991fe237a140865e78c69bd36678634fe0883716fb5b2ef453f4104536
generated_at: 2026-12-24T23:33:25.906086+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/admin-key/tests/integration/admin-key.test.ts

## Purpose
Integration tests for the `admin-key` module, run through the mounted app. They check that the shared admin key signs in and nothing else does. They also check that the key is a boot-checked secret, and that a second sign-in module can't be registered beside `admin-key`. The tests run on the "empty tier", where `admin-key` is the only sign-in module.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `KEY`: `'ab'.repeat(32)`, a 32-byte hex string, the shortest key the config accepts.
- `A_NOTE`: a note body (`title`, `body`) that the create route accepts.
- `describe('POST /notes with the admin key')`: sends a bearer to `/notes` through `apiWithEnv`. The right key returns 201. A wrong key returns 401. With `NODE_ADMIN_KEY` unset, a bearer equal to `KEY` still returns 401.
- `describe('GET /admin-key')`: the right key returns 204 with an empty body. A wrong key returns 401.
- `bootWith(key)`: returns a thunk that calls `assertConfigIn([adminKeyConfig.slice], { NODE_ENV: 'production', NODE_ADMIN_KEY: key })`. It simulates the production boot gate over this module's config slice only.
- `describe('the key is a boot-checked secret')`: a `'too-short'` key throws an error matching `/NODE_ADMIN_KEY/`. An undefined key and a valid key both boot without throwing.
- `describe('a second sign-in module beside the key')`: inside `jest.isolateModulesAsync`, it imports fresh copies of `@kernel/authentication`, `@infrastructure/config/store` and `../../module`. It sets `NODE_ADMIN_KEY` with `overrideEnvironment`. It then registers a stand-in auth resolver with `registerAuthResolver`. Calling `isolatedAdminKey.onRegistered()` must then throw `'two sign-in modules installed'`.

## Relationships
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): `setupTestDb` provides the database setup for the suite.
- `@tests/api` (`tests/support/api.ts`): `apiWithEnv` builds the app with chosen environment values (here `NODE_ADMIN_KEY`) for the HTTP requests.
- `@infrastructure/config/define` (`src/infrastructure/config/define.ts`): `assertConfigIn` runs the boot-time config validation against a given slice and environment.
- `../../config` (`src/modules/admin-key/config.ts`): exports `adminKeyConfig`, whose `slice` is passed to `assertConfigIn` to test the key-length rule.
- `../../module`, `@kernel/authentication` and `@infrastructure/config/store`: imported only inside the isolated last test, for the module's `onRegistered()` hook, the auth resolver registration and the environment override.

## Notes
- The last test uses `jest.isolateModulesAsync` so the stand-in sign-in resolver and the environment override don't leak into other tests.
- The one-sign-in-module rule is shown with a stand-in resolver. A tree that also holds `account` cannot build an app with the key set, so the test doesn't use the real `account` module.
- The boot tests pass `NODE_ENV: 'production'` explicitly. A missing key is allowed at boot, and requests then get 401.
