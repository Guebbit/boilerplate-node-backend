---
source: tests/contract/password-set-paths.test.ts
source_sha256: ca1bc1fdc619dd6594c2d1178cdada596649acd821ce77a665fcf334c85d23eb
context_sha256: 33451c402aee9f1825086e80371004455575e6a348db41325dcfb93b99422d49
generated_at: 2026-12-25T00:41:41.719750+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/password-set-paths.test.ts

## Purpose
A system-scoped contract test that checks every place a password is written refuses a breached password. It does this once across all entry points, instead of adding a test each time a gap is found in one of them. It also pins the list of password-setting routes in the bundled OpenAPI contract, so a new route that sets a password can't appear unnoticed.

## Key elements
- `BREACHED_PASSWORD` (`'Password1!'`): an entry on the breached-passwords list that is within the length bounds, so only the list can refuse it.
- `PasswordSetPath`: interface with a `name` and an `attempt()` method. `attempt()` tries to set the breached password over HTTP and returns the `response` plus an `assertNoChange()` check.
- `signupPath`: `POST /account/signup`. Its no-change check is that no user row exists for the email.
- `changePath`: `POST /account/password`. It authenticates as a user and sends the current password. Its no-change check is that logging in with the old password still returns 200.
- `resetPath`: `POST /account/password/reset/confirm`. It creates a user and plants a one-hour `'password'` token. Its no-change check is that the old password still logs in.
- `describe.each([signupPath, changePath, resetPath])`: asserts each path answers 422 and writes nothing.
- `describe('signup and the length-only rule')`: asserts signup also refuses `'12345678'`, a common password that satisfies only the length bounds, with 422.
- `RawSpec`, `SPEC_FILE`, `bodySchemaNames`, `operationsThatSetAPassword`: read `openapi.yaml` from `REPO_ROOT` and return the sorted `METHOD /route` strings for operations whose request-body schema has a property that `$ref`s `/PasswordNew`.
- Canary test: asserts that list equals exactly `POST /account/password`, `POST /account/password/reset/confirm` and `POST /account/signup`.

## Relationships
- `tests/support/contract.ts`: imported for its side effects via `@tests/contract`.
- `tests/support/setup-test-db.ts`: `setupTestDb()` prepares the test database.
- `tests/support/http.ts`: provides `api()` (the HTTP client) and `authenticateAs('user')` (returns the user and a bearer token).
- `src/modules/users/tests/factories.ts`: provides `createUser`, `PLAIN_PASSWORD` and `userRepository`.
- `src/modules/users/repository.ts`: the repository behind `userRepository`. The signup check uses `findOne({ email })` on it.
- `src/modules/account/tests/factories.ts`: `plantToken` seeds the reset token.
- `tests/support/paths.ts`: `REPO_ROOT` locates the bundled contract file.
- `tests/support/api.ts`: not imported directly. It is probably reached through the other support helpers.

## Notes
- Change and reset are two entry points to one shared write. Per the module comment, `src/modules/account/services/password.ts#passwordWrite` is where `passwordChangeWithCurrent` and `completePasswordReset` both end. Signup runs its own check (`signup.ts#signup`).
- The canary reads the bundled `openapi.yaml`, which `npm run contracts:bundle` writes. A stale or missing bundle affects that test.
- A new password-setting route fails the canary until it is added to the expected list on purpose and given a breach-check case. Login, re-auth and delete-account carry a password to prove it, not to set it, so they are excluded.
