---
source: src/modules/account/tests/integration/two-factor-concurrency.test.ts
source_sha256: 03972dbe1e9b377065aaca023775ef366e25d05db830d1b5f1d317d0c576bae8
context_sha256: 0d6425a35d4f192f02c2db20352e749034387030c0dc33a1fdc663b1ce0279e3
generated_at: 2026-12-14T11:37:20.131233+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/two-factor-concurrency.test.ts

## Purpose
Integration test suite that exercises two-factor one-time secrets under parallel requests against the real app. It checks that each single-use secret (backup code, mailed 2FA code, step-up code) can be spent only once, and that attempt counters count every miss. Assertions are meant to hold under every request interleaving, not just one lucky ordering.

## Key elements
- `mockOutbox` / `jest.mock('@infrastructure/adapters/mailer')`: replaces `enqueueEmail` so queued mails are captured in memory (the only place a delivered code exists in the clear). Other mailer exports stay real. The `mock*` prefix is required because `jest.mock` is hoisted.
- `setupTestDb()` plus a `beforeEach` that sets `NODE_MAIL_TRANSPORT: 'outbox'` and clears the outbox.
- Helpers:
  - `mailedCode(template)`: digits from the newest queued mail of a template. It throws if none exists.
  - `confirmEmail`: calls `POST /account/2fa/methods/email/confirm`.
  - `signedIn`: creates a verified user and logs in.
  - `armedAccount`: signs in, sets up and confirms TOTP, and returns the backup codes.
  - `challengeFor`: mints a fresh login challenge via `buildLoginChallenge`, one per racing request.
  - `loginWith`: calls `POST /account/login/2fa`.
  - `storedCodes`: reads the stored backup-code digests.
  - `oauthOnlySession`: creates a passwordless user with a session started via `startSession(['google'])`.
  - `reauthWith`: calls `POST /account/reauth` with the email method.
- Test groups:
  - **Backup code in parallel**:
    - The same code sent twice succeeds once and leaves 9 stored codes.
    - Two different codes both succeed and leave 8.
    - A login racing a regeneration leaves exactly the regenerated set, compared by `hashBackupCode` digests.
  - **Mailed 2FA code in parallel**:
    - The same code sent twice succeeds once.
    - `DELIVERED_CODE_MAX_ATTEMPTS + 3` parallel wrong guesses still make the right code fail with 422.
  - **Step-up (reauth) code in parallel**:
    - Same-code single use.
    - The wrong-guess ceiling.
    - Sending or spending a code does not change the account's `versionOf`.
  - **First backup-code set**: confirming TOTP and email in parallel stores one set, and every handed-out code matches a stored digest.

## Relationships
- Drives the app over HTTP through `tests/support/http.ts` (`api`). Also uses `tests/support/setup-test-db.ts`, `tests/support/environment.ts` (`setEnvironment`), `tests/support/totp.ts` (`codeFor`), `tests/support/session-epoch.ts` (`forgetSessionEpoch`) and `tests/support/callers.ts` (`testCallerContext`).
- `src/modules/users/tests/factories.ts` supplies `createUser`, `PLAIN_PASSWORD` and `userRepository`. The repository comes from `src/modules/users/repository.ts` and is used to read credentials and backup-code state directly.
- `src/modules/account/services/index.ts` (`twoFactorService`) and `src/modules/account/services/two-factor-challenge.ts` (`buildLoginChallenge`) are called directly at service level.
- `src/modules/account/two-factor/index.ts` provides `DELIVERED_CODE_MAX_ATTEMPTS` and `hashBackupCode`. `src/modules/account/two-factor/backup-codes.ts` is a neighbor, but this file does not import it directly.
- `src/modules/account/session/jwt.ts` provides `startSession` and `createAccessToken`, used to build OAuth-style sessions.
- `src/infrastructure/persistence/versioning.ts` provides `versionOf`, used for the version-stability check.
- `tests/support/api.ts` is a neighbor, but this file does not import it directly.

## Notes
- `forgetSessionEpoch(bearer)` is called after 2FA changes, presumably so the existing bearer token stays usable. The file doesn't say why.
- Wrong-guess tests deliberately exceed the attempt ceiling by 3, then expect the correct code to be rejected with 422.
- `Array.prototype.findLast` and `toSorted` are used, so the runtime must support them.
