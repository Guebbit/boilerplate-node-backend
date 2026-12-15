---
source: src/modules/account/tests/integration/link-crash-window.test.ts
generated_at: 2026-12-14T11:31:35.640818+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/link-crash-window.test.ts

## Purpose
Integration test for the "crash window" of one-time links (email verification, email change confirm, email change undo, and others). It checks that spending the token and the write it unlocks commit in a single transaction. If the write fails, the link stays live and the account is unchanged, and a retry with the same link succeeds. Each flow gets a case that fails its own write once. The failure is injected after the spend has run, so the restored token row shows the transaction rolled back. See `docs/modules/account-sessions.md#spending-a-link`.

## Key elements
- **`setupTestDb()` / `beforeEach`**: sets up the test database and sets `NODE_MAIL_TRANSPORT=outbox`. `afterEach` calls `jest.restoreAllMocks()`.
- **`connectionReset()`**: an `ECONNRESET` error with no driver label, so nothing retries it.
- **`transientFailure()`**: a `MongoServerError` labelled `TransientTransactionError`, which the driver treats as safe to re-run the whole transaction for.
- **Read helpers**:
  - `holds(userId, type)`: whether the account still has a token of that type.
  - `storedField(userId, key)`: one stored field, credentials included.
  - `addressesOf(userId)`: `email`, `previousEmail` and `pendingEmail`.
- **Fixture builders**:
  - `pendingChange()`: an account with `after@example.com` pending and its `email-change` token planted.
  - `changedAccount()`: an account moved off `old@example.com`, with a live `email-change-undo` token.
  - `lockedAccount(email)`: an account in its deletion grace period.
  - `armedAccount()`: an account with TOTP armed through the real API, returning its backup codes.
- **Test groups visible**:
  - Email verification link: a failed write leaves the link live, and a retry returns 204.
  - Email change confirmation:
    - a failed write leaves the link live and the address unchanged, and a retry works;
    - a transient error re-runs the whole transaction, keeps the undo address, and emits exactly one `user.profile_changed` outbox event;
    - a failed outbox row write rolls the change back.
  - Email change undo:
    - a failed write leaves the link live, and a retry works;
    - a 409 when the old address is taken leaves the link live and ends every session, and a retry works once the address is freed.
  - Undo racing a confirmation: the `spend` method of the verification token repository is wrapped so a confirmation lands between the lookup and the transaction. The test then checks that the old address is restored.

The file imports `buildLoginChallenge`, `linkProviderToSignedInAccount`, `OAuthIdentityTakenError`, `startOAuthLink` and `MongoServerError`. The visible helpers and cases do not show how all of them are used, so the other flows probably cover 2FA login challenges and OAuth linking.

## Relationships
- **`src/modules/users/repository.ts`** and **`src/modules/users/tests/factories.ts`**: the factories provide `createUser`, `userRepository`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD`. The tests spy on `userRepository.save` to inject failures.
- **`src/modules/account/tests/factories.ts`**: provides `plantToken`, `sessionRowsOf` and `tokenTypesOf`.
- **`src/modules/account/repository.ts`**: its `verificationTokenRepository` has `spend` spied on to simulate the race.
- **`src/kernel/outbox.ts`**: `outboxEventModel` is mocked (`create`) and counted, and `settleOutboxNudges` waits for pending outbox work.
- **`src/modules/account/services/oauth.ts`** and **`src/modules/account/services/two-factor-challenge.ts`**: imported to exercise the OAuth link and 2FA login-challenge flows.
- **`tests/support/*`**:
  - `api.ts` and `http.ts`: HTTP requests against the app.
  - `setup-test-db.ts`: database setup.
  - `environment.ts`: environment overrides.
  - `totp.ts`: TOTP code generation.
  - `cookies.ts`: `cookieHeader` for session cookies.
  - `session-epoch.ts`: `forgetSessionEpoch`.
  - `callers.ts`: `testCallerContext`.

## Notes
- A failed write is expected to return a status of 500 or higher. The 409 undo case is the exception.
- `connectionReset` has no `TransientTransactionError` label, so it exercises the plain rollback path. `transientFailure` exercises the transaction retry path, where the second attempt starts from a document the first attempt already edited.
- `jest.spyOn(...).mockRejectedValueOnce` fails only the first write, so the retry in the same test runs unmocked.
