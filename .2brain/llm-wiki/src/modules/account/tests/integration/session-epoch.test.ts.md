---
source: src/modules/account/tests/integration/session-epoch.test.ts
generated_at: 2026-12-19T06:19:59.883552+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/session-epoch.test.ts

## Purpose
Integration tests for the session epoch (`tokensValidAfter`). A token minted before the epoch is refused, whether it is an access token or a refresh token. Each "I may be compromised" event moves the epoch. The tests use the real clock. The token claim and the epoch are compared in whole seconds, so cases that need "before the bump" wait just over a second.

## Key elements
- `setupTestDb()` and a `beforeEach` that sets `NODE_MAIL_TRANSPORT: 'outbox'`.
- `PAST_THE_SECOND_MS` (1100) and `nextSecond()`: sleep so the next token falls in a later whole second.
- `loginAs(email)`: logs in through `POST /account/login`. It returns a `Bearer` access token and the `__Host-session` refresh cookie as a `Cookie` header.
- `statusWith(bearer)`: returns the status of `GET /account`, which is 200 while the token is live and 401 once it is not.
- `changedAccount()`: builds a user whose address was changed from `old@example.com`, with a live `email-change-undo` token (`undo-me`).
- `describe('a token minted before the epoch')`: covers three cases.
  - `bumpSessionEpoch` makes the access token get a 401.
  - `/refresh` returns 401 even though the refresh token is still stored.
  - An older bump arriving late does not lower the epoch.
- `describe('the events that move the epoch')`: covers these events.
  - Password change: other devices die, and the caller's old access token also dies. The re-minted token and refresh cookie work.
  - Logout-all (`DELETE /account/sessions`): it signs the caller out too and clears the cookie. If the revocation fails, the response is 5xx, no cookie is cleared, and other sessions stay live.
  - Plain logout: it leaves other devices alone and leaves `tokensValidAfter` unset.
  - Arming a TOTP 2FA factor: it kills other sessions, including their refresh tokens, and re-mints the actor's cookie.
  - Completed password reset: it purges pending one-time tokens, MFA challenges and sessions, and sets the epoch.
  - `/account/reauth`: it retires the refresh token it was given.
- `describe('"this wasn\'t me" ...')`: covers email-change undo.
  - Old tokens are refused even when the undo fails with 409 because the old address was taken.
  - An `account.sessions_revoked` outbox event is emitted with reason `email-change-undo`, even when the restore fails.
- `describe('a credential change moves the epoch in its own write')`: mocks `bumpSessionEpoch` to reject. It restores mocks in `afterEach`. The visible cases begin with "email-change confirm".

## Relationships
- `src/modules/users/friends/account.ts` (`accountUserService`): the tests call `bumpSessionEpoch` directly, and spy on `findAuthenticatableById` and `bumpSessionEpoch`.
- `src/modules/users/repository.ts` (`userRepository`, imported via `src/modules/users/tests/factories.ts`): reads `tokensValidAfter` with `findByIdWithCredentials` and sets `previousEmail` with `updateMany`.
- `src/modules/users/tests/factories.ts`: supplies `createUser`, `PLAIN_PASSWORD`, `REPLACEMENT_PASSWORD` and `userRepository`.
- `src/modules/account/tests/factories.ts`: supplies `plantToken`, `sessionRowsOf` and `tokenRowsOf`, which seed and inspect token and session rows.
- `src/kernel/outbox.ts`: `outboxEventModel` and `settleOutboxNudges` are used to assert on the `account.sessions_revoked` events.
- `tests/support/*`: `http` provides `api` to drive the HTTP endpoints, `cookies` provides `cookieHeader`, `environment` provides `setEnvironment`, `setup-test-db` prepares the database, and `totp` provides `codeFor` for 2FA confirmation.

## Notes
- The tests depend on real time. `nextSecond()` waits about 1.1 seconds, which makes the suite slow and sensitive to the whole-second comparison.
- In the logout-all failure test, the first `findAuthenticatableById` call (the guard's read) passes through. The second call (the service's own read) is mocked to reject.
- The final describe block makes `bumpSessionEpoch` fail on purpose. Its point is that credential changes must still end sessions without depending on that call.
