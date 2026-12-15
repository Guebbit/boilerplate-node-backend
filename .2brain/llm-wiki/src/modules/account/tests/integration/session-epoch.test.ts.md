---
source: src/modules/account/tests/integration/session-epoch.test.ts
generated_at: 2026-12-14T11:35:40.027246+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/session-epoch.test.ts

## Purpose
Integration tests for the session epoch (`tokensValidAfter`). A token minted before the epoch is refused, whether it is an access token or a refresh token. These tests check which "I may be compromised" events move the epoch, and what each event does to the caller's session and to other devices. The tests use the real clock. The token claim and the epoch both compare in whole seconds, so cases that need "before the bump" wait about 1.1s.

## Key elements
- `setupTestDb()` and a `beforeEach` that sets `NODE_MAIL_TRANSPORT=outbox`.
- `PAST_THE_SECOND_MS` (1100) and `nextSecond()`: sleep so the next token is stamped in a later whole second.
- `loginAs(email)`: POSTs `/account/login` and returns `{ bearer, cookie }`. The cookie is the `__Host-session` refresh cookie as a `Cookie` header.
- `statusWith(bearer)`: returns the status of `GET /account` (200 if the token is live, 401 if not).
- `changedAccount()`: builds a user whose email was changed from `old@example.com`, with a live `email-change-undo` token (`undo-me`).
- Test groups:
  - **A token minted before the epoch**:
    - Refused as an access token.
    - Refused at `/refresh`, even though the refresh token is still stored.
    - An older `bumpSessionEpoch` arriving late does not lower the epoch.
  - **The events that move the epoch**:
    - A password change keeps the caller working through a re-minted session and kills the caller's old access token and every other device.
    - Logout-all (`DELETE /account/sessions`) signs the caller out with no re-mint and clears the cookie.
    - Logout-all returns 5xx, clears no cookie and ends no other session when revocation fails.
    - A plain logout leaves other devices alone and leaves `tokensValidAfter` unset.
    - Confirming TOTP setup kills other sessions and their refresh tokens, and re-mints the actor's refresh cookie.
    - A completed password reset purges pending one-time tokens and challenges (`password`, `verify`, `email-change`, `mfa-challenge`) and all sessions.
    - Re-authenticating retires the refresh token it was given.
  - **"This wasn't me" (email-change undo)**:
    - Sessions are ended before the address is touched, even when the old address was taken meanwhile (409).
    - An `account.sessions_revoked` outbox event with reason `email-change-undo` is emitted even when the restore fails.
  - **A credential change moves the epoch in its own write**: `bumpSessionEpoch` is mocked to reject, so only a change that no longer depends on it can still end sessions. The visible part starts an `email-change confirm` case.

## Relationships
- `tests/support/http.ts` (`api`), `tests/support/setup-test-db.ts`, `tests/support/environment.ts`, `tests/support/totp.ts` (`codeFor`) and `tests/support/cookies.ts` (`cookieHeader`) provide HTTP, DB, env, TOTP and cookie helpers.
- `src/modules/users/friends/account.ts` supplies `accountUserService`. The tests call `bumpSessionEpoch` directly, and spy on `bumpSessionEpoch` and `findAuthenticatableById`.
- `src/modules/users/tests/factories.ts` supplies `createUser`, `userRepository`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD`. `userRepository` is used to read credentials and update `previousEmail`; `src/modules/users/repository.ts` is the users repository module behind it.
- `src/modules/account/tests/factories.ts` supplies `plantToken`, `sessionRowsOf` and `tokenRowsOf`.
- `src/kernel/outbox.ts` supplies `outboxEventModel` and `settleOutboxNudges`, used to assert the `account.sessions_revoked` event.

## Notes
- Timing: tests that assert a pre-epoch token dies call `nextSecond()` first, or pass a future date such as `Date.now() + PAST_THE_SECOND_MS` to `bumpSessionEpoch`.
- The logout-all failure test mocks `findAuthenticatableById` twice. The first call (the guard) passes through to the real implementation and the second (the service's read) rejects.
- The final describe block restores mocks in `afterEach` via `jest.restoreAllMocks()`.
