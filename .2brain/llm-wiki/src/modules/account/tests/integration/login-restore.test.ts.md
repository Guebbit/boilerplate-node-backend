---
source: src/modules/account/tests/integration/login-restore.test.ts
source_sha256: 66f3e8046b98c8c5d5758f632c6a6c3e60c8ea49d695c55d37dcd0669dede844
context_sha256: 6d8492f50d28583ad4d2ba3415b65f62da27fd14c02e72c455580bca653caf5a
generated_at: 2026-12-14T11:32:09.173426+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/login-restore.test.ts

## Purpose
HTTP-level integration tests for signing in to an account that is in its deletion grace period. A correct password check returns a "claim check" (challenge) instead of a session, and `POST /account/login/restore` then cancels the deletion and starts the session. The tests cover the password flow, the TOTP second-factor flow (code first, then restore), and the OAuth callback flow.

## Key elements
- `setupTestDb()` / `beforeAll` — sets up the test database and registers the fake OAuth provider under the name `'fake'`.
- `daysFromNow(days)` — date helper. Negative values give dates in the past.
- `pendingAccount(overrides)` — creates a verified user, then schedules its deletion with a deletion epoch 60 seconds in the past and a purge date 20 days ahead.
- `signIn(email, password)` — calls `POST /account/login`.
- `armTotp(email)` — signs in, then runs TOTP setup and confirm for an account that isn't locked yet, and returns the secret.
- `claimCheck(email)` — creates a pending account, signs in, and returns the `challenge`.
- Test groups:
  - **`POST /account/login` in deletion grace**:
    - Returns 200 with `{deletionPending, challenge, expiresAt, purgeAt}`, no `Set-Cookie`, no session rows, and the account stays `deletedBy: 'owner'`.
    - A wrong password gives the same 401 as for an unknown user, compared with `withoutInstance`.
    - A banned account, or one past `purgeAt`, gets a plain 401, and the two responses match.
  - **`POST /account/login/restore`**:
    - Restores the account, and the returned token works on `GET /account`. `deletedAt` and `purgeAt` are cleared.
    - A claim check can't be reused.
    - Unknown, expired (planted with `plantToken` and a negative TTL) and missing challenges all return 401.
    - If `purgeAt` passes after sign-in, restore returns 401 and the account stays locked.
  - **Second factor**: the first login returns `mfaRequired`, `/account/login/2fa` then returns `deletionPending`, and restore returns 200. No `__Host-session` cookie is set before the restore.
  - **OAuth callback**: redirects with `deletionPending=1`, `purgeAt` and `expiresAt` query params. It sets a `__Host-oauth_deletion_challenge` cookie and no session cookie. Restore then works from that cookie alone, with an empty body.

## Relationships
- `@tests/http` (`api()`), `@tests/setup-test-db`, `@tests/totp` (`codeFor`), `@tests/cookies` (`cookieHeader`, `setCookie`) and `@tests/problem` (`withoutInstance`) provide the request, DB, TOTP, cookie and problem-body helpers.
- `src/modules/users/tests/factories.ts` provides `createUser`, `PLAIN_PASSWORD` and `userRepository`. The repository is used to inspect state, update `purgeAt` and link an OAuth account (`linkOAuthAccount`).
- `src/modules/users/friends/account.ts` provides `accountUserService`, whose `scheduleOwnDeletion` puts accounts into the pending state.
- `src/modules/account/tests/factories.ts` provides `plantToken` and `sessionRowsOf`. `src/modules/account/token-types.ts` provides `DELETION_RESTORE_TOKEN_TYPE`, used to plant an expired token.
- `src/modules/account/oauth/providers/index.ts` (`registerOAuthProvider`) and `scenarios/support/doubles/account/oauth-fake.ts` (`fakeOAuthProvider`) supply the fake OAuth flow.

## Notes
- The pending state is set up with a service call. Tests for the "past purge" cases then force `purgeAt` directly through `userRepository.updateMany`.
- The user's `email` is the only thing that varies between tests. Several tests use distinct emails (`banned@`, `late@`, `late-restore@`, `oauth-pending@`) so they don't collide within the shared DB.
- In the 2FA test, TOTP is armed before deletion is scheduled, because `armTotp` only works on an account that isn't locked yet.
- The second TOTP code uses `codeFor(secret, 1)`, while the confirmation uses offset `0`.
