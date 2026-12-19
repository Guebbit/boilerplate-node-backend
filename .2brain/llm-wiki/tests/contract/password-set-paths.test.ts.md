---
source: tests/contract/password-set-paths.test.ts
generated_at: 2026-12-19T06:27:35.402647+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/password-set-paths.test.ts

## Purpose
A system-scoped contract test that checks every place a password gets written refuses a breached password. The three owner-only entry points are signup, the authenticated change and the reset/setup link. Each is exercised over HTTP in one parameterized suite, so no entry point can skip the breach check. A canary test reads the bundled OpenAPI spec and pins the exact list of password-setting routes. A new route that sets a password therefore fails the test until someone adds it on purpose.

## Key elements
- `BREACHED_PASSWORD` (`'Password1!'`): an entry in `src/modules/account/rules.breached-passwords.txt`. It is within the length bounds, so only the breach list can refuse it.
- `PasswordSetPath`: interface with a `name` and an `attempt()` function. `attempt()` tries to set the breached password and returns the `response` plus an `assertNoChange()` check.
- `signupPath`: `POST /account/signup`. `assertNoChange` checks that no user row exists for the email.
- `changePath`: `POST /account/password`. It authenticates as `'user'` and sends the current password. `assertNoChange` checks that logging in with the old password still returns 200.
- `resetPath`: `POST /account/password/reset/confirm`. It plants a `'password'` token, then confirms with the breached password. `assertNoChange` checks that the old-password login still works.
- `describe.each([...])('$name refuses a breached password')`: asserts 422 and no change for each path.
- `signup and the length-only rule`: signup with `'12345678'` must return 422. It is a common password that passes the length bounds.
- `RawSpec`, `SPEC_FILE`, `bodySchemaNames`, `operationsThatSetAPassword`: read the bundled `openapi.yaml` from `REPO_ROOT`. They find operations whose request-body schema has a property that `$ref`s `PasswordNew`, and return a sorted list of `METHOD /route` strings.
- `the routes that can set a password`: asserts that list equals exactly `POST /account/password`, `POST /account/password/reset/confirm` and `POST /account/signup`.

## Relationships
- `tests/support/contract.ts`: imported for its side effects as `@tests/contract`.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module level to prepare the test database.
- `tests/support/http.ts`: supplies `api()` (supertest client) and `authenticateAs()` (returns the user and a bearer token).
- `tests/support/paths.ts`: supplies `REPO_ROOT`, used to locate the bundled `openapi.yaml`.
- `src/modules/users/tests/factories.ts`: supplies `createUser`, `PLAIN_PASSWORD` and `userRepository`.
- `src/modules/users/repository.ts`: the repository behind `userRepository`. The signup check uses it to confirm no row was created.
- `src/modules/account/tests/factories.ts`: supplies `plantToken`, which creates the reset token.
- `tests/support/api.ts`: listed as a graph neighbor. The file imports nothing from it directly. It likely sits behind the `@tests/http` helpers.

## Notes
- The module header explains that change and reset share one write, `src/modules/account/services/password.ts#passwordWrite`. They are two entry points on one already-tested rule. Signup runs its own check (`signup.ts#signup`), which is why it needs its own cases.
- The canary depends on the bundled `openapi.yaml`, which `npm run contracts:bundle` writes. A stale or missing bundle affects that test.
- The canary only detects routes whose body schema has a property referencing `PasswordNew`. Routes that only prove a password (login, re-auth, delete-account) are intentionally excluded.
