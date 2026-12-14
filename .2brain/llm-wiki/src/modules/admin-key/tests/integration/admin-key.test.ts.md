---
source: src/modules/admin-key/tests/integration/admin-key.test.ts
source_sha256: c893de3fb86e1ba61bdefd4e1094fe54078e7bedf9e22d03bb913bad671d7bed
context_sha256: e12471991fe237a140865e78c69bd36678634fe0883716fb5b2ef453f4104536
generated_at: 2026-12-14T08:11:24.751894+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/admin-key/tests/integration/admin-key.test.ts

## Purpose
Integration tests for the `admin-key` module, exercised through the mounted app. They verify that the shared admin key signs a caller in and nothing else does, that the key is a boot-checked secret, and that a second sign-in module cannot be registered beside it. The file runs on the empty tier, where `admin-key` is the only sign-in module.

## Key elements
- `KEY`: `'ab'.repeat(32)`, a 32-byte hex string, the shortest key the config accepts.
- `A_NOTE`: a note body (`{ title, body }`) that the create route accepts.
- `describe('POST /notes with the admin key')`: uses `apiWithEnv({ NODE_ADMIN_KEY })` to post to `/notes` with a `Bearer` header.
  - The right key returns 201.
  - A wrong key returns 401.
  - A bearer that looks like a key returns 401 when no key is configured (`NODE_ADMIN_KEY: undefined`).
  - No credential returns 401.
- `describe('GET /admin-key')`: the right key returns 204 with an empty body. A wrong key and no credential both return 401.
- `bootWith(key)`: returns a thunk that runs `assertConfigIn([adminKeyConfig.slice], { NODE_ENV: 'production', NODE_ADMIN_KEY: key })`.
  - A key shorter than 32 bytes throws an error matching `/NODE_ADMIN_KEY/`.
  - An undefined key and a valid key both boot without error.
- `describe('a second sign-in module beside the key')`: inside `jest.isolateModulesAsync`, it:
  - imports fresh copies of `@kernel/authentication`, `@infrastructure/config/store` and `../../module`;
  - sets `NODE_ADMIN_KEY` with `overrideEnvironment`;
  - registers a stand-in auth resolver through `registerAuthResolver`;
  - expects `isolatedAdminKey.onRegistered()` to throw `'two sign-in modules installed'`.

## Relationships
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at the top level to prepare the test database.
- `tests/support/api.ts`: `apiWithEnv` builds the app with the given environment overrides and returns the HTTP client for the route tests.
- `src/infrastructure/config/define.ts`: `assertConfigIn` is the boot gate used by `bootWith`.
- `src/modules/admin-key/config.ts`: exports `adminKeyConfig`, whose `slice` is the config validated in the boot tests.
- The module under test (`../../module`), `@kernel/authentication` and `@infrastructure/config/store` are imported dynamically in the last case.

## Notes
- The last case uses `jest.isolateModulesAsync` so the kernel, config and module copies are fresh. The stand-in resolver is then the only other sign-in module, which stays out of the other tests.
- The file's header says a tree that also holds `account` cannot build an app with the key set. The last case proves this with a stand-in rather than the real `account` module.
- The boot tests use `NODE_ENV: 'production'` to mimic a deployment.
