---
source: src/modules/account/tests/integration/two-factor.test.ts
source_sha256: ab3b09e96c5b7e62a3ea95ed21a6ff31dd6228d9c60ee515fbf7b9b93bcef3aa
context_sha256: 64309aacc387f64bcbcc956be50a57b2414bddf3c9c335b92752760515d38290
generated_at: 2026-12-25T00:11:46.179660+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/two-factor.test.ts

## Purpose
End-to-end integration suite for two-factor authentication. It enrolls a device (TOTP) factor and a delivered (email) factor, logs in through the two-step challenge, removes a factor, and disables the rest. Everything runs through the real Express app, so routing, guards and serialization are exercised. The header calls out a bypass check at the bottom of the file as the most important test: a challenge token must not authenticate a request on its own.

## Key elements
- `mockOutbox` – array that captures every mail passed to the mocked `enqueueEmail` (`@infrastructure/adapters/mailer`). It is the only way to read a delivered code, because the account stores only its HMAC. The `mock*` prefix is required because `jest.mock` is hoisted.
- `setupTestDb()` – sets up the test database.
- `beforeEach` hooks – set `NODE_MAIL_TRANSPORT` to `outbox`, so a mailed code is offered. The default `log` transport drops it. A second hook clears `mockOutbox`.
- `mailedCode()` – returns the digits from the latest `account.two-factor-code` mail. It throws if none was queued.
- `mailsOf(template)` – returns all queued mails for a template, oldest first.
- `authenticateVerified()` / `authenticateUnverified()` – create a user, log in over HTTP and return `{ user, bearer }`. The email factor requires a verified address, and `authenticateAs`'s default is verified.
- `enrollTotp(bearer)` – runs TOTP setup and confirm, using `codeFor(secret, 0)`. It returns `{ secret, backupCodes }`.
- `enrollEmail(bearer, proof?)` – runs email setup and confirm, reading the code from the outbox. `proof` is a code from an already-armed factor, which a second factor needs. It returns `{ backupCodes }`.
- `forgetSessionEpoch(bearer)` – called after each enroll helper.
- `startLogin(email)` – does only the password step of `POST /account/login`, which answers with a challenge.
- `mintChallenge(userId)` – creates a fresh DB-backed MFA challenge at the service level through `buildLoginChallenge(user, ['pwd'])`, with no login round trip.
- Visible `describe` blocks:
  - `status` – `GET /account/2fa` on a fresh account, an unverified account (email shown as un-enrollable with a reason), and after enrolling (method moves from `available` to `methods`, 10 backup codes).
  - `status while an enrollment is pending` – an unconfirmed setup is not listed as armed. Re-running setup on an armed email is refused with 422 before the code is checked, so the backup code is not spent. A device-factor replace keeps the old factor armed.
  - `changing factors once one is armed` – the first factor needs no code. A second method or a replace without a code returns 422, and the armed factor stays armed.
- Other suite content is beyond what is shown here. Imports of `decodeJwt`, `RememberTier`, `setCookie`, `getExpiryTime`, `DELIVERED_CODE_MAX_ATTEMPTS`, `twoFactorService`, `testCallerContext`, `mintSession`, `plantToken`, `logger` and `authTwoFactorSecretUnreadableTotal` suggest further coverage of session expiry, remember tiers, attempt limits and the unreadable-secret metric.

## Relationships
- `tests/support/*` (`http`, `environment`, `cookies`, `callers`, and `api`) – supply the HTTP client (`api`, `authenticateAs`), environment overrides, cookie handling and caller contexts. `http.ts` is the shared rationale for driving the real app.
- `src/modules/users/tests/factories.ts` – `createUser`, `userRepository`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD`.
- `../factories` (`src/modules/account/tests/factories.ts`) – `mintSession` and `plantToken`.
- `src/modules/account/services/two-factor-challenge.ts` – `buildLoginChallenge`, used by `mintChallenge`.
- `src/modules/account/services/index.ts` – `twoFactorService`.
- `src/modules/account/two-factor/index.ts` – `DELIVERED_CODE_MAX_ATTEMPTS`.
- `src/modules/account/session/config.ts` – `getExpiryTime`.
- `src/modules/users/repository.ts` – the repository whose `findByIdWithCredentials` loads the user for `mintChallenge`. It is reached through `userRepository`, imported via the users test factories.
- `src/modules/account/metrics.ts` and `src/infrastructure/adapters/logger.ts` – imported for assertions on the unreadable-secret counter and on logging.
- `src/types/index.ts` – `RememberTier`.

## Notes
- The mailer is mocked with `jest.requireActual` spread and an overridden `enqueueEmail`. Nothing is sent, so tests depend on `NODE_MAIL_TRANSPORT=outbox` to make mail delivery count as reaching a person.
- Suites state verified or unverified accounts explicitly rather than relying on `authenticateAs`'s verified default.
- The enroll helpers call `forgetSessionEpoch` after confirming, presumably so the session reflects the new factor state.
