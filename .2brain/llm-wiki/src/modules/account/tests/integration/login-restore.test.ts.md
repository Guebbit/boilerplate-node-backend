---
source: src/modules/account/tests/integration/login-restore.test.ts
source_sha256: 1643560ff8ba9632b606f26f13a9c4c998db846712f149d3a6ab18364c90099f
context_sha256: 6d8492f50d28583ad4d2ba3415b65f62da27fd14c02e72c455580bca653caf5a
generated_at: 2026-12-25T00:07:38.156629+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/login-restore.test.ts

## Purpose
HTTP-level integration tests for signing in to an account that is in its deletion grace period. A correct password check returns a "claim check" (`challenge`) instead of a session. `POST /account/login/restore` then cancels the deletion and starts the session. When a second factor is armed, the code is asked for first and the claim check comes after. The OAuth callback flow is covered too.

## Key elements
- `setupTestDb()` and a `beforeAll` that registers the `fake` OAuth provider through `registerOAuthProvider`.
- `daysFromNow(days)` returns a date offset from now. Negative values give past dates.
- `pendingAccount(overrides)` creates a verified user, then calls `accountUserService.scheduleOwnDeletion` with a deletion epoch one minute in the past and a `purgeAt` 20 days out.
- `signIn(email, password)` calls `POST /account/login`.
- `armTotp(email)` logs in, runs TOTP setup and confirm on an account that isn't locked yet, and returns the secret.
- `claimCheck(email)` creates a pending account, signs in, and returns `body.challenge`.
- Test groups:
  - **Login during grace:**
    - The response is 200 with `deletionPending`, `challenge`, `expiresAt` and `purgeAt`. No cookie is set, there are no session rows, and `deletedBy` stays `'owner'`.
    - A wrong password gives the same 401 body as an unknown email.
    - A banned account, or one past `purgeAt`, gets a plain 401.
  - **`POST /account/login/restore`:**
    - It restores the account and starts a session, and the returned token can read `/account`.
    - A claim check can't be reused.
    - Unknown, expired and missing claim checks all return 401.
    - The restore fails with 401 and the account stays locked if `purgeAt` passes after sign-in.
  - **Second factor:**
    - The flow is login (`mfaRequired`), then `/account/login/2fa` (`deletionPending`), then restore.
    - The test asserts that no `__Host-session` cookie is set.
  - **OAuth callback:**
    - The callback returns a 302 whose query holds `deletionPending=1`, `purgeAt` and `expiresAt`.
    - The claim check is set in the `__Host-oauth_deletion_challenge` cookie, with no session cookie.
    - Restore works from that cookie alone.

## Relationships
- `tests/support/http.ts` (`api`), `tests/support/setup-test-db.ts`, `tests/support/totp.ts` (`codeFor`), `tests/support/cookies.ts` (`cookieHeader`, `setCookie`) and `tests/support/problem.ts` (`withoutInstance`) are the test harness. `withoutInstance` strips the problem `instance` field before comparing error bodies. `tests/support/api.ts` is also a neighbor, but this file doesn't import it directly.
- `src/modules/users/tests/factories.ts` supplies `createUser`, `PLAIN_PASSWORD` and `userRepository`, which is used to read and mutate user state directly. That includes `updateMany` on `purgeAt` and `linkOAuthAccount`.
- `src/modules/users/friends/account.ts` supplies `accountUserService`, whose `scheduleOwnDeletion` puts accounts into grace.
- `src/modules/users/repository.ts` is a neighbor. The file reaches the repository through the factories' `userRepository` export, not by importing it directly.
- `src/modules/account/tests/factories.ts` supplies `plantToken` and `sessionRowsOf`. `plantToken` plants an expired token of type `DELETION_RESTORE_TOKEN_TYPE`, imported from `src/modules/account/token-types.ts`.
- `src/modules/account/oauth/providers/index.ts` and `scenarios/support/doubles/account/oauth-fake.ts` supply `registerOAuthProvider` and `fakeOAuthProvider`, which stand in for a real provider in the OAuth test.

## Notes
- `armTotp` must run before the deletion is scheduled, because it logs in with the password and a pending account would get a claim check instead of a token.
- The expired-token test plants a token with `ttlMs: -1000` and `amr: ['pwd']`.
- The tests don't mock the services. They go through the real HTTP API and database. They only fake the OAuth provider.
