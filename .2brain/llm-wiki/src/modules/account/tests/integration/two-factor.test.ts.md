---
source: src/modules/account/tests/integration/two-factor.test.ts
source_sha256: 26574666b5464bf003050364a6e834f0e2bcadc615a311a14b4c21d4ca77a2a7
context_sha256: 64309aacc387f64bcbcc956be50a57b2414bddf3c9c335b92752760515d38290
generated_at: 2026-12-14T11:37:51.030123+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/two-factor.test.ts

## Purpose
End-to-end integration suite for two-factor authentication. It drives the real Express app over HTTP (routing, guards and serialization all run) to enroll a device (TOTP) factor and an emailed-code factor, log in through the two-step challenge, remove a factor, and disable the rest. Its header singles out a bypass check as the most important test: a challenge token must not be able to authenticate a request on its own.

## Key elements
- `mockOutbox` / `jest.mock('@infrastructure/adapters/mailer')`: `enqueueEmail` is replaced so queued mails are pushed into an in-memory array. This is the only way to read a delivered code, since the account stores only its HMAC. The `mock*` prefix is required because `jest.mock` is hoisted.
- `setupTestDb()` plus two `beforeEach` hooks. One sets `NODE_MAIL_TRANSPORT` to `outbox` so a mailed code is offered. The other clears the outbox.
- `mailedCode()`: returns the digits from the latest `account.two-factor-code` mail. It throws if none was queued.
- `mailsOf(template)`: returns all queued mails for a template.
- `authenticateVerified()` / `authenticateUnverified()`: create a user with or without a verified email, log in through `POST /account/login`, and return `{ user, bearer }`.
- `enrollTotp(bearer)`: calls TOTP setup, then confirm with a code from `codeFor(secret, 0)`. It returns `secret` and `backupCodes`.
- `enrollEmail(bearer, proof?)`: calls email setup (with an optional proof code for a second factor), confirms with the mailed code, and returns `backupCodes`.
- Both enroll helpers call `forgetSessionEpoch(bearer)` after confirming.
- `startLogin(email)`: performs the password step only, which answers with a challenge instead of a token.
- `mintChallenge(userId)`: builds a fresh DB-backed login challenge directly via `buildLoginChallenge(user, ['pwd'])`, skipping the HTTP round trip.
- Visible `describe` blocks:
  - `status`: `GET /account/2fa` reports `enabled`, `methods`, `available` (with `enrollable` and `reason`), and `backupCodesRemaining`. A fresh account has none armed and 10 backup codes after enrolling.
  - `status while an enrollment is pending`: an unconfirmed method is not armed. An armed email refuses a replace with 422 before any code is checked, so no backup code is spent. The device factor stays armed while a replace awaits confirm.
  - `changing factors once one is armed`: the first factor needs no code. A second method or a replace without a code gets 422.
- The file continues past this point.

## Relationships
- `tests/support/*` (`http`, `environment`, `cookies`, `callers`, `api`): supply the `api()` / `authenticateAs` HTTP harness, environment overrides, cookie and caller-context helpers. Some are imported through `@tests/...` aliases. The header cites `tests/support/http.ts` for the real-app approach.
- `src/modules/users/tests/factories.ts`: `createUser`, `userRepository`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD`.
- `src/modules/users/repository.ts`: the repository behind `userRepository`, used by `mintChallenge` via `findByIdWithCredentials`.
- `src/modules/account/services/two-factor-challenge.ts`: `buildLoginChallenge`.
- `src/modules/account/services/index.ts`: `twoFactorService`.
- `src/modules/account/two-factor/index.ts`: `DELIVERED_CODE_MAX_ATTEMPTS`.
- `src/modules/account/session/config.ts`: `getExpiryTime`.
- `src/modules/account/tests/factories.ts`: `plantToken`.
- `src/modules/account/metrics.ts`: `authTwoFactorSecretUnreadableTotal`.
- `src/infrastructure/adapters/logger.ts`: `logger`.
- `src/types/index.ts`: `RememberTier`.

## Notes
- Several other imports are not visible in use in the shown portion: `decodeJwt`, `setCookie`, `testCallerContext`, `REPLACEMENT_PASSWORD`, `twoFactorService`, `getExpiryTime`, `plantToken`, `logger`, `authTwoFactorSecretUnreadableTotal` and `DELIVERED_CODE_MAX_ATTEMPTS`. They presumably serve later tests.
- `authenticateAs` verifies the account by default. This suite creates users explicitly through `authenticateVerified` / `authenticateUnverified` instead of relying on that default.
- The email factor requires a verified address. An unverified account sees email as `enrollable: false` with a `reason`.
- Once any factor is armed, enrolling or replacing another requires a code from an armed factor, which can be a backup code.
- The default test mail transport is `log`, which drops mail. The suite switches to `outbox` so codes are offered.
