---
source: src/modules/account/tests/contract/session-view.contract.test.ts
source_sha256: a999c6b4166c669587466917e4b54de52944d1104c5f02df2fe20328198e8ec8
context_sha256: bf7ba3894bc000f5d674903340db6180c8f006173ce4967c9bb65238c0e43b7a
generated_at: 2026-12-14T11:27:54.685812+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/contract/session-view.contract.test.ts

## Purpose
Contract test checking that the session answers carry what a client would otherwise ask for next. A sign-in returns the account view (account, abilities, idle clock). A token refresh returns the abilities. Each test covers one entry point and checks that it publishes the same abilities `GET /account` does.

## Key elements
- `signIn(email)`: helper that POSTs `/account/login` with the factory's `PLAIN_PASSWORD` and expects 200.
- `describe('a password sign-in')`:
  - Returns `account` with `id` and `email`, a non-empty `abilities.tenant`, no `abilities.subjects`, and a string `activity.lastActiveAt`.
  - For a staff user (`editor` role, verified), a fresh sign-in reports `idleTimeoutSeconds` and `idleRemainingSeconds` of 1800 and `lifetimeRemainingSeconds` of 86,400.
  - For a customer, `activity` omits `idleRemainingSeconds` and `lifetimeRemainingSeconds`.
  - `login.body.account.abilities` equals the `abilities` from a following `GET /account`.
  - A wrong password returns 401 with no `account` in the body.
- `describe('a token refresh')`: POSTs `/account/refresh` with the session cookie. It expects 200 and the same abilities as the login in jwt mode. It expects 404 in cookie mode.

## Relationships
- `setupTestDb()` from `tests/support/setup-test-db.ts` prepares the database.
- `api()` from `tests/support/http.ts` makes the HTTP requests.
- `cookieHeader` from `tests/support/cookies.ts` builds the `__Host-session` cookie header.
- `createUser` and `PLAIN_PASSWORD` come from `src/modules/users/tests/factories.ts`.
- `getSessionMode()` from `src/modules/account/session/config.ts` switches the refresh and credential expectations between `jwt` and `cookie` mode.
- `import '@tests/contract'` loads the shared contract-test support in `tests/support/contract.ts`.

## Notes
- The tests adapt to the deployment's session mode:
  - In `jwt` mode, login returns a bearer `token`, and the "same abilities" test authenticates with `Authorization: Bearer`.
  - In `cookie` mode, the test uses the session cookie instead, and `/account/refresh` is expected to return 404.
- The 86,400-second lifetime is the config default (`NODE_SESSION_LIFETIME_STAFF`). The test asserts it as a whole value because a new session has used none of it.
- The refresh test authenticates with the cookie from login even in jwt mode.
