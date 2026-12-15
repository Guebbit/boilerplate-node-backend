---
source: src/modules/account/tests/integration/step-up-otp.test.ts
source_sha256: c05e22857835069ff9d0899b58d0809db109428e0017304dde8e3927715e45e9
context_sha256: d8b5723d233d6370ef663ebf86c435f3c8201764c9a7817b9e9ddd6bbe7d91b9
generated_at: 2026-12-14T11:37:01.825600+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/step-up-otp.test.ts

## Purpose
Integration test suite for step-up authentication on accounts with a second factor (TOTP). It checks that the identity routes (email change, password change, account deletion) demand an `otp` proof in the session, that re-authenticating earns only what it proved, and that an email change can be undone from the old address's link. Accounts without 2FA are expected to see no new requirements.

## Key elements
- **`mockOutbox` and the `enqueueEmail` mock**: `jest.mock` replaces `enqueueEmail` from `@infrastructure/adapters/mailer`, keeping the rest of the real module. Each queued mail (`to`, `template`, `data`) is pushed to `mockOutbox`, which is cleared in `beforeEach`.
- **`sessionWith(userId, amr)`**: mints a session through `continueSession` and `createAccessToken`, claiming the given `amr` list. It returns a `Bearer` header value and a `__Host-session` cookie. It is a re-mint standing in for a session that predates the account arming its factor.
- **`tokenOfLastMail(template)`**: parses the `token=` value out of the latest mail's `linkUrl` for that template. It throws if none was mailed.
- **`armedAccount(email?)`**: creates a verified user, logs in, runs TOTP setup and confirm using `codeFor`, then calls `forgetSessionEpoch`. It returns the user and the backup codes.
- **`statusOf`, `emailOf`, `undo`, `requestChange`**: small helpers. They read a response status, read the stored email via `userRepository.findByIdWithCredentials`, post to `/account/email-change/undo`, and post to `/account/email-change`.
- **`requested()`**: creates a user with `old@example.com`, requests a change, and returns the undo token (`account.email-change-notice` mail) and the confirm token (`account.verify-request` mail).
- **Test groups**:
  - *The identity routes, for an account with a second factor*:
    - A session with only `pwd` gets 401 `REAUTH_REQUIRED` with `details.methods: ['otp']`.
    - A session with `pwd` and `otp` passes.
    - Password change and deletion are gated the same way.
    - An account without 2FA is unaffected.
  - *`POST /account/reauth` with an otp*:
    - A password-only reauth drops `otp`, so the route returns 401 again.
    - A valid code (a backup code) earns `otp`.
    - A wrong code gives 422, and a locked account gives 429.
    - A wrong password does not spend a code attempt (`mfaFailures` stays 0).
    - A code from an account with no 2FA gives 422.
  - *Undoing an email change*:
    - After confirmation, undo returns 204 and restores the old email. It clears `previousEmail` and sets `tokensValidAfter`.
    - Undo of a pending change clears `pendingEmail` and kills the confirmation link.

## Relationships
- `tests/support/*` (`http`/`api`, `setup-test-db`, `environment`, `totp`, `session-epoch`): the HTTP client, test database lifecycle, env overrides (`NODE_MAIL_TRANSPORT: 'outbox'`), TOTP code generation, and clearing the session epoch after 2FA setup.
- `src/modules/users/tests/factories.ts`: provides `createUser`, `userRepository`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD`.
- `src/modules/users/repository.ts`: this is the repository behind `userRepository`. It is used to read stored credentials and to run `updateMany` that sets `mfaFailures` and `mfaLockedUntil`.
- `src/modules/account/session/jwt.ts`: `createAccessToken` and `continueSession` mint the sessions under test.
- `src/modules/account/tests/factories.ts`: the file imports `plantToken` and `removeTokensOfKind`. The visible part of the file doesn't use them.
- `scenarios/support/demo.ts` and `tests/support/api.ts`: listed as graph neighbors, but the visible content doesn't show any direct interaction.

## Notes
- Imports use the `@tests/…` alias for support modules (for example, `@tests/http`), while the neighbor list shows these under `tests/support/`.
- Sessions made with `sessionWith` skip the real login flow on purpose. A first-session mint would refuse an account that already has a factor armed.
- The email-change tests assert on the contents of mailed links (tokens extracted from `linkUrl`), not on a real mail transport.
