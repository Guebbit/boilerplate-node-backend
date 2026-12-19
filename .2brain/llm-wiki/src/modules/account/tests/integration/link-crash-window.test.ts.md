---
source: src/modules/account/tests/integration/link-crash-window.test.ts
source_sha256: 26321d02117dcd6aa5f186a6200411a5f3c7c67bf352a6895904e18c3a469c3f
context_sha256: ebc91c6f1a1732eb3a9e796579fa5f581a8927f1a306c586dc23cc63dde03055
generated_at: 2026-12-19T06:19:42.318432+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/link-crash-window.test.ts

## Purpose
Integration test for the "crash window" of one-time account links. It checks that spending a link's token and the write the link unlocks commit in one transaction. If the write fails, the link stays live and the account is unchanged, so a retry with the same link succeeds. Each flow gets a case that fails that flow's own write once. The write is failed after the spend has run, so the token row only comes back because the transaction aborted. The module doc points to `docs/modules/account-sessions.md#spending-a-link`.

## Key elements
- **Setup:** `setupTestDb()` is called at module level. `beforeEach` sets `NODE_MAIL_TRANSPORT` to `outbox`, and `afterEach` calls `jest.restoreAllMocks()`.
- **Failure helpers:**
  - `connectionReset()` builds an `ECONNRESET` error with no driver label, so nothing retries it.
  - `transientFailure()` builds a `MongoServerError` labelled `TransientTransactionError`, which the driver treats as safe to rerun.
- **Assertion helpers:**
  - `holds(userId, type)` reports whether the account still holds a token of that type.
  - `storedField(userId, key)` reads one field, credentials included.
  - `addressesOf(userId)` returns `email`, `previousEmail` and `pendingEmail`.
- **Fixture builders:**
  - `pendingChange()` creates an account with `after@example.com` pending and an `email-change` token planted.
  - `changedAccount()` creates an account moved from `old@example.com` with an `email-change-undo` token planted.
  - `lockedAccount(email)` creates an account that is soft-deleted with its grace period still running.
  - `armedAccount()` creates an account with TOTP armed through the real HTTP endpoints. It returns the user and the backup codes.
- **Visible test groups:**
  - Email verification link: a failed `userRepository.save` leaves the link live, and a retry returns 204.
  - Email change confirmation link:
    - A failed write leaves the link live, and a retry succeeds.
    - A transient error reruns the whole transaction. The result keeps `previousEmail` as the undo address and writes exactly one `user.profile_changed` outbox event.
  - Email change confirmation, a later write failing: if `outboxEventModel.create` fails, the address is unchanged and the token is still live.
  - Email change undo link:
    - A failed write leaves the link live, and a retry succeeds.
    - A 409 when the old address is taken leaves the link live and ends every session. The session rows are gone and `/account/refresh` returns 401. Once the address is freed, the same link works.
  - Undo link racing a confirmation: the token spend is wrapped so a confirmation lands between the undo's lookup and its transaction. The undo should still restore the old address.

## Relationships
- **`src/modules/users/repository.ts`:** `userRepository` is spied on (`save`) to inject failures. It is also used for `updateMany` setup and `findByIdWithCredentials` reads. The test imports it from `src/modules/users/tests/factories.ts`, alongside `createUser`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD`.
- **`src/modules/account/repository.ts`:** `verificationTokenRepository` is imported, and its `spend` method is wrapped to simulate the race.
- **`src/kernel/outbox.ts`:** `outboxEventModel` is counted and made to fail on `create`, and `settleOutboxNudges` is awaited.
- **`src/modules/account/services/oauth.ts`:** imports `linkProviderToSignedInAccount`, `OAuthIdentityTakenError` and `startOAuthLink`. They are not used in the visible part of the file.
- **`src/modules/account/services/two-factor-challenge.ts`:** imports `buildLoginChallenge`. It is not used in the visible part.
- **`src/modules/account/tests/factories.ts`:** provides `plantToken`, `sessionRowsOf` and `tokenTypesOf`.
- **`tests/support/*`:**
  - `http` provides `api()`, which drives the `/account/...` endpoints.
  - `setup-test-db` provides the database setup.
  - `environment` provides `setEnvironment`.
  - `totp` provides `codeFor`.
  - `cookies` provides `cookieHeader`.
  - `session-epoch` provides `forgetSessionEpoch`.
  - `callers` provides `testCallerContext`, which is imported but not used in the visible part.

## Notes
- Failures are injected once with `mockRejectedValueOnce` or `mockImplementationOnce`. Failed requests are asserted as `status >= 500`.
- `connectionReset` is deliberately unlabelled, so the whole-transaction rerun is only exercised by the separate `transientFailure` case.
- The transient case comments that the second attempt starts from a document the first attempt already edited. It asserts that `previousEmail` still ends up as the original address.
- The imports `@tests/*`, `@kernel/*` and `@modules/*` are path aliases.
