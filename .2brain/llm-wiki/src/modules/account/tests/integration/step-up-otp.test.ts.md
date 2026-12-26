---
source: src/modules/account/tests/integration/step-up-otp.test.ts
source_sha256: 814cb198a9926a8254d292fff0e0b6cce3206553e837097481e9037bf568a996
context_sha256: 1f35b824f81dc42bad0ea58e7ee46acd761a05f82da6876673ebd426ef02995e
generated_at: 2026-12-25T00:11:16.841723+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/step-up-otp.test.ts

## Purpose
Integration tests for step-up authentication on accounts that have a second factor (TOTP) armed. They check that the identity routes (email change, password change, account deletion) require an `otp` proof in the session's `amr`, and that `POST /account/reauth` grants only what it proved. They also cover undoing an email change from the old address's link. An account without 2FA is checked to see no new requirement.

## Key elements
- **`mockOutbox`** and the `jest.mock` of `@infrastructure/adapters/mailer`: `enqueueEmail` is replaced so every queued mail (`to`, `template`, `data`) is recorded. The rest of the mailer module stays real.
- **`setupTestDb()`** and a `beforeEach` that sets `NODE_MAIL_TRANSPORT: 'outbox'` and clears the outbox.
- **`sessionWith(userId, amr)`**: builds a session straight from the token layer with `continueSession` and `createAccessToken`. It returns a `bearer` header value and a `__Host-session` `cookie`. It is a re-mint, standing for a session that existed before the factor was armed.
- **`tokenOfLastMail(template)`**: reads the `token=` query value from the newest mail of that template's `linkUrl`. It throws if no such mail exists.
- **`armedAccount(email?)`**: creates a verified user, logs in, runs TOTP setup and confirm, then calls `forgetSessionEpoch`. It returns the user and their backup codes.
- **`statusOf`**, **`emailOf`**, **`undo`**, **`requestChange`**: small helpers for response status, the stored email, spending an undo token, and requesting an email change.
- **`requested()`**: an account that has asked for an email change from `old@example.com`. It returns the bearer, the undo token (`account.email-change-notice`) and the confirm token (`account.verify-request`).
- **Test groups**:
  - *Identity routes for a 2FA account*:
    - A `['pwd']` session gets 401 `REAUTH_REQUIRED` with `details.methods: ['otp']` on the email, password and delete routes.
    - A `['pwd','otp']` session passes.
    - An account with no 2FA is unchanged.
  - *`POST /account/reauth` with an otp*:
    - A password-only reauth drops `otp`, so the otp-gated route returns 401 again.
    - A valid backup code earns `otp`.
    - A wrong code gives 422, and a locked account gives 429.
    - A wrong password spends no MFA attempt (`mfaFailures` stays 0).
    - A code sent for an account with no 2FA gives 422.
  - *Undoing an email change*:
    - After confirmation, undo returns 204 and restores the old email. It clears `previousEmail` and sets `tokensValidAfter`.
    - A pending change can also be cancelled with the undo token, and that kills its confirmation link.
    - The rest of this group is not shown here.

## Relationships
- Uses `api` from `tests/support/http.ts` for requests. It also uses `setupTestDb`, `setEnvironment`, `codeFor` (TOTP codes), and `forgetSessionEpoch` from the other `tests/support/*` helpers.
- Uses `createUser`, `userRepository`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD` from `src/modules/users/tests/factories.ts`. It reads and updates stored users through `userRepository` (`findByIdWithCredentials`, `updateMany`).
- Uses `createAccessToken` and `continueSession` from `src/modules/account/session/jwt.ts` to mint sessions.
- Imports `plantToken` and `removeTokensOfKind` from `src/modules/account/tests/factories.ts`. They are not used in the visible part.
- Exercises the email-change flow in `src/modules/account/services/email-change.ts` through its HTTP routes, not by importing it.

## Notes
- Mailer mocks are hoisted by Jest, so `mockOutbox` must keep the `mock` prefix.
- `armedAccount` calls `forgetSessionEpoch` after setup, because arming 2FA would otherwise leave the login session's epoch in the way. Tests then build fresh sessions with `sessionWith`.
- Backup codes serve as the `otp` proof in reauth tests, and each one can be used once.
