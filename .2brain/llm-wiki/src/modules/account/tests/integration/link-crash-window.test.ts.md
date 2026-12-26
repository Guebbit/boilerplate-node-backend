---
source: src/modules/account/tests/integration/link-crash-window.test.ts
source_sha256: 15433af7b5015f06c5df8ed449921ee37034a6a5b4c0fc64aa77c447a1eac59d
context_sha256: ebc91c6f1a1732eb3a9e796579fa5f581a8927f1a306c586dc23cc63dde03055
generated_at: 2026-12-25T00:07:05.387015+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/link-crash-window.test.ts

## Purpose
Integration test suite for the "crash window" of one-time account links (email verification, email change confirm/undo, and others). It checks that spending the token and the write it unlocks commit in one transaction. If the write fails, the link stays live and the account is unchanged, and retrying with the same link succeeds. Each flow gets a case that fails that flow's own write once. The write is failed after the spend has run, so a restored token row proves the transaction rolled back. The file's `@see` points to `docs/modules/account-sessions.md#spending-a-link`.

## Key elements
- **Setup**: `setupTestDb()` runs once. A `beforeEach` sets `NODE_MAIL_TRANSPORT=outbox`, and an `afterEach` calls `jest.restoreAllMocks()`.
- **Failure injectors**:
  - `connectionReset()` returns an error with code `ECONNRESET` and no driver label, so nothing retries it.
  - `transientFailure()` returns a `MongoServerError` labelled `TransientTransactionError`, which makes the whole transaction rerun.
- **Assertion helpers**:
  - `holds(userId, type)` checks whether the account still has a token of that type.
  - `storedField` reads one field of the stored account, credentials included.
  - `addressesOf` returns `email`, `previousEmail` and `pendingEmail`.
  - `revokeRows()` counts `account.sessions_revoked` outbox rows.
- **Fixture builders**:
  - `pendingChange()` makes an account with `after@example.com` pending and its `email-change` token planted.
  - `changedAccount()` makes an account moved off `old@example.com`, with its `email-change-undo` link live.
  - `lockedAccount(email)` makes an account in its deletion grace period.
  - `armedAccount()` makes an account with TOTP armed through the real API, and returns its backup codes.
- **Test groups** (the file is cut off partway, so later groups aren't covered):
  - Email verification link: a failed `userRepository.save` leaves the link live, and a retry returns 204.
  - Email change confirmation: the same fail-then-retry case. A transient error reruns the transaction, keeps `previousEmail`, and emits exactly one `user.profile_changed` outbox event. A failed outbox `create` leaves the address unchanged.
  - Email change undo: fail-then-retry. A 409 when the old address is taken leaves the link live but ends every session (`/account/refresh` returns 401), and the same link works once the address is freed. When the revoke outbox row can't be written, the address and link are unchanged but the sessions are still ended.

## Relationships
- `src/kernel/outbox.ts`: provides `outboxEventModel`, which tests count and spy on (`create`), and `settleOutboxNudges`.
- `src/modules/account/repository.ts`: `verificationTokenRepository` is imported.
- `src/modules/account/services/two-factor-challenge.ts` and `src/modules/account/services/oauth.ts`: `buildLoginChallenge`, `linkProviderToSignedInAccount`, `OAuthIdentityTakenError` and `startOAuthLink` are imported for the 2FA and OAuth link cases, which fall in the part of the file not shown here.
- `src/modules/users/tests/factories.ts`: `createUser`, `userRepository` and the password constants. `userRepository` is re-exported from there for use in this file; its `save` is the usual write that gets failed, and `findByIdWithCredentials` and `updateMany` are used for reads and fixture setup. `src/modules/users/repository.ts` is the module that backs the user repository.
- `src/modules/account/tests/factories.ts`: `plantToken`, `sessionRowsOf` and `tokenTypesOf`.
- `tests/support` helpers:
  - `http.ts`: `api` drives HTTP requests.
  - `setup-test-db.ts` and `environment.ts`: `setupTestDb` and `setEnvironment` prepare the database and environment.
  - `totp.ts`: `codeFor` generates TOTP codes.
  - `cookies.ts`: `cookieHeader` reads the session cookie.
  - `session-epoch.ts`: `forgetSessionEpoch` clears the session epoch.
  - `callers.ts`: `sessionCallerContext` is imported.

## Notes
- Tests send real HTTP requests to endpoints such as `/account/email-change/confirm` and `/account/email-change/undo`. A failed write is expected to produce a 5xx response.
- Mocks use `mockRejectedValueOnce`, so each test fails its write once and the retry runs for real.
- In the undo-link 409 case, sessions are ended even though the link survives.
