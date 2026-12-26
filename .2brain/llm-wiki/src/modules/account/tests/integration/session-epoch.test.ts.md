---
source: src/modules/account/tests/integration/session-epoch.test.ts
source_sha256: 243ba2640a7d8a4371ff579b2621a96bdcc3b9a130d0370cc108aa21828a109e
context_sha256: 5647091ccc877356ce493333973597a5bec153687af85060910c1122e6d64716
generated_at: 2026-12-25T00:09:42.372850+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/session-epoch.test.ts

## Purpose
Integration tests for the session epoch (`tokensValidAfter`) on the account module. A token minted before the epoch is refused, as an access token and at `/account/refresh`. Each "I may be compromised" event moves the epoch. The tests use the real clock. Every bump stores a value later than the previous one, so cases never need to wait.

## Key elements
- `setupTestDb()` and a `beforeEach` that sets `NODE_MAIL_TRANSPORT=outbox`.
- `loginAs(email)` posts to `/account/login`. It returns the `Bearer` access token and the `__Host-session` refresh cookie as a `Cookie` header.
- `statusWith(bearer)` calls `GET /account` and returns the status code. 200 means the token is live and 401 means it is not.
- `describe('a token minted before the epoch')`:
  - Bumping the epoch makes the old access token return 401.
  - Bumping also makes `/refresh` return 401, even though the refresh token is still stored.
  - An older bump that arrives late never lowers the epoch. The stored value lands 1 ms after the later one, and `bumpSessionEpoch` returns that value.
- `describe('the events that move the epoch')` covers:
  - A password change keeps the caller working through a re-minted token and cookie, and kills other devices. The caller's old access token also dies.
  - Logout-all (`DELETE /account/sessions`) returns 204, signs the caller out with no re-mint, and clears the cookie.
  - Logout-all fails closed. If the revocation read throws, the response is 5xx, no cookie is cleared, and other devices stay live.
  - A plain logout leaves other devices alone and leaves `tokensValidAfter` unset.
  - Confirming a TOTP 2FA factor kills other sessions, including their refresh tokens, and re-mints the actor's refresh cookie.
  - A completed password reset deletes all token rows (`password`, `verify`, `email-change` and `mfa-challenge`) and all session rows, and sets the epoch.
  - `/account/reauth` retires the refresh token it was given and leaves a single session row.
- Helpers:
  - `changedAccount()` builds a user whose email was changed, with `previousEmail` and a live `email-change-undo` token.
  - `deferred()` creates a promise that is settled externally.
  - `holdSaveOpen()` spies on `accountUserService.setPassword` and holds it open, like a slow argon2 hash, until `release` is called. It also exposes `arrived`, which resolves once the save is reached.
  - `startChange()` starts a password change from a live session without awaiting it.
- `describe('the moment a password change cuts the old sessions off')` has `afterEach(jest.restoreAllMocks)`. Its first case refuses a login that checked the old password while the save was open and minted a token after it. The visible content ends partway through that case.

## Relationships
- **`@tests/*` support** (`api`, `setupTestDb`, `setEnvironment`, `codeFor`, `cookieHeader`):
  - Provide the HTTP client, DB lifecycle, environment overrides, TOTP code generation and cookie extraction.
  - The tests drive the app end to end through these.
- **`@modules/users/friends/account`** (`accountUserService`):
  - Used directly for `bumpSessionEpoch`, and spied on for `findAuthenticatableById` and `setPassword`.
- **`@modules/users/tests/factories`**: supplies `createUser`, `userRepository` and the password constants.
- **`../factories`** (account): supplies `plantToken`, `sessionRowsOf`, `tokenRowsOf`, `tokenTypesOf` and `holdRestoreOpen`.
- **`../../services` (`accountService`), `../../repository` (`verificationTokenRepository`), `@kernel/outbox`, `@kernel/events` and `@infrastructure/adapters/logger`**:
  - Imported, so later tests in the file use them.
  - The visible portion does not show how they are used.

## Notes
- The epoch is read through `userRepository.findByIdWithCredentials(...).tokensValidAfter`. It is `undefined` until the first bump.
- The logout-all failure test relies on call order. The guard's account read goes through unmocked, and the service's own read is the second call, which rejects.
- Tests that use `jest.spyOn` need `restoreAllMocks`. Only the final `describe` block visibly does this.
