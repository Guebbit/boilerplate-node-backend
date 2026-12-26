---
source: src/modules/account/tests/integration/two-factor-concurrency.test.ts
source_sha256: 53c877cb031f50f6db2ba7fe90d80a122842b3d6471bb18ab76ae532c6595e1c
context_sha256: 0d6425a35d4f192f02c2db20352e749034387030c0dc33a1fdc663b1ce0279e3
generated_at: 2026-12-25T00:11:34.479685+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/two-factor-concurrency.test.ts

## Purpose
Integration tests, run against the real app, that check one-time secrets in the two-factor and step-up flows. Each secret that may be spent once is spent once under parallel requests, and each wrong-guess counter counts every miss. The assertions are meant to hold under every request interleaving, not only when one request happens to win.

## Key elements
- **`mockOutbox`**: collects every mail passed to the mocked `enqueueEmail` (`@infrastructure/adapters/mailer`). The `mock` prefix is required because `jest.mock` is hoisted. It is the only place a delivered code exists in the clear, and `beforeEach` clears it.
- **`mailedCode(template)`**: returns the digits of the newest queued mail for a template. It throws if there is none.
- **`signedIn()`**: creates a verified user, logs in and returns the user and a bearer token.
- **`armedAccount()`**: signs in, sets up and confirms TOTP, calls `forgetSessionEpoch`, and returns the backup codes.
- **`challengeFor(userId)`**: builds a fresh login challenge with `buildLoginChallenge`, so each racing request gets its own.
- **`loginWith(userId, code)`**: calls `POST /account/login/2fa` with a fresh challenge and a backup code.
- **`storedCodes(userId)`**: reads the stored backup-code digests fresh.
- **`confirmEmail`**, **`oauthOnlySession`**, **`reauthWith`**: helpers for the email-confirm route, a passwordless OAuth-style session, and `POST /account/reauth`.
- **Test groups**:
  - Backup codes spent in parallel:
    - The same code sent twice succeeds once.
    - Two different codes both succeed and leave 8 stored.
    - A login racing a regeneration leaves exactly the regenerated set.
  - Mailed 2FA codes:
    - A code used twice succeeds once.
    - After `DELIVERED_CODE_MAX_ATTEMPTS + 3` parallel wrong guesses, the correct code is still refused with 422.
  - Step-up (reauth) codes:
    - The same one-use and attempt-ceiling checks as above.
    - The account version (`versionOf`) does not change when a code is sent or spent.
  - Confirming TOTP and email in parallel for the first time:
    - One response is 200 and the other is 401.
    - Only one factor ends up enrolled.
    - The backup codes handed out match the stored set exactly.

## Relationships
- Drives the app over HTTP through `tests/support/api.ts` and `tests/support/http.ts` (imported as `@tests/http`).
- Uses `setupTestDb` for the database, `setEnvironment` to set `NODE_MAIL_TRANSPORT: 'outbox'`, `codeFor` to generate TOTP codes, `forgetSessionEpoch` to drop the session epoch after factors change, and `testCallerContext` as the caller context.
- Uses `createUser`, `PLAIN_PASSWORD` and `userRepository` from the users test factories (`src/modules/users/tests/factories.ts`). `userRepository` reads credentials with `findByIdWithCredentials`; the repository module is `src/modules/users/repository.ts`.
- Uses `twoFactorService` from `src/modules/account/services/index.ts`.
- Uses `buildLoginChallenge` from `src/modules/account/services/two-factor-challenge.ts`.
- Imports `DELIVERED_CODE_MAX_ATTEMPTS` and `hashBackupCode` from `src/modules/account/two-factor/index.ts`; the backup-code logic lives in `two-factor/backup-codes.ts`.
- Uses `startSession` and `createAccessToken` from `src/modules/account/session/jwt.ts` to mint the OAuth-style token.
- Uses `versionOf` from `src/infrastructure/persistence/versioning.ts` for the version-unchanged check.

## Notes
- Only `enqueueEmail` is mocked. The rest of the mailer module is real, and mail is offered only where `NODE_MAIL_TRANSPORT` is `outbox`.
- Each racing login uses its own challenge, so a conflict comes from the shared secret and not from a shared challenge.
- In the dual-confirm test, the first confirm ends the sessions the second was made under, so exactly one factor is armed. The expected statuses are `[200, 401]`.
