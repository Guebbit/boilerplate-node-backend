---
source: src/modules/account/tests/contract/reauth.contract.test.ts
source_sha256: 02fb3f8a4da5c2c24621ddd833d34cd7ae878cdf122e58a5d7a7ca827d1aba07
context_sha256: 3ace952a844c8eb95a1602c4baf3acd249bcf352bd8e88c263c0f1595314be39
generated_at: 2026-12-14T11:27:48.235788+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/contract/reauth.contract.test.ts

## Purpose
Contract tests for step-up re-authentication in the account module. They cover which reauth methods an account is offered, the mailed-code flow for accounts with no password, and what the re-minted session claims in `amr`. The password path's session behaviour (cookie tiers, failed re-mint) is tested in `api.contract.test.ts`, not here.

## Key elements
- **`mockOutbox` and the `enqueueEmail` mock**: `jest.mock` replaces `enqueueEmail` from `@infrastructure/adapters/mailer` and pushes `{ template, data }` into `mockOutbox`. Nothing is actually sent. The rest of the mailer module keeps its real implementation.
- **`mailedCode()`**: returns the `code` from the latest `account.reauth-code` mail in the outbox.
- **`sessionFor(amr, withPassword)`**: builds a verified user and a session with `mintSession`. The user comes from `createUser` if it has a password. Otherwise it is a provider-style account created via `userRepository.create` (`oauthonly`). It returns `{ user, bearer, jwtCookie }`.
- **`reauthByEmail(bearer)`**: POSTs to `/account/reauth/methods/email/send`, then POSTs the mailed code to `/account/reauth`.
- **Test groups**:
  - `GET /account/reauth` checks the offered methods: `['password']`, `['email']`, or `[]` for an account with no password and no verified address.
  - `POST /account/reauth/methods/email/send` covers these cases:
    - It mails a code and returns a masked `sentTo` (`o***h@example.com`).
    - It returns 422 for an account that has a password.
    - It returns 429 inside the cooldown.
    - It returns 422 for an unknown method (`sms`).
  - `POST /account/reauth with a mailed code` covers these cases:
    - A code typed with a dash is accepted.
    - The re-minted session claims only `['email']`.
    - A code is single-use.
    - A wrong code returns 422, not 401.
    - Five wrong guesses burn the code.
    - A code with nothing sent is refused.
    - An account that has a password is refused.
    - A stale passwordless session becomes fresh again and can then `POST /account/export` (202).
    - A stale session gets 401 on `GET /account/export/file`.
    - A stale session can still read export status (200, `ready`).
  - `the step-up window` checks that the window is read per request. It sets `NODE_REAUTH_TIME_SENSITIVE` to `60` and freezes the clock. The rest of this group is not shown here.

## Relationships
- `@tests/contract` is imported for its side effects, and `setupTestDb()` from `tests/support/setup-test-db.ts` prepares the DB.
- `tests/support/http.ts` supplies `api` and `bearerForCookie`.
- `tests/support/clock.ts` supplies `freezeDate` and `advanceDate`, which push sessions past the window.
- `tests/support/environment.ts` supplies `setEnvironment`, used to set `NODE_MAIL_TRANSPORT=outbox` and `NODE_REAUTH_TIME_SENSITIVE`.
- `tests/support/file-sandbox.ts` supplies `emptyFileSandbox`, used in the `afterEach` sweep.
- `src/kernel/config.ts` supplies `reauthWindowSeconds('sensitive')`, which sizes the clock advance past the window.
- `src/modules/users/tests/factories.ts` supplies `createUser`, `userRepository` and `PLAIN_PASSWORD`. `PLAIN_PASSWORD` is imported but not used in the visible part of the file.
- `src/modules/account/tests/factories.ts` supplies `mintSession`.
- `src/modules/account/tests/contract/support.ts` supplies `bearerIn` and `claimedAmr`, which read the re-minted session from a response.
- `src/modules/account/model.ts` supplies `sessionModel`, which is imported but not used in the visible part.
- `src/modules/account/services/export.ts` supplies `settleInlineExports`, which waits for background export builds.
- `tests/support/api.ts`, `tests/support/contract.ts` and `src/modules/users/repository.ts` are graph neighbors. The visible code has no direct interaction with them, apart from the `@tests/contract` side-effect import.

## Notes
- A mailed code is offered only where mail reaches a person. The suite's default `log` transport drops it, so a `beforeEach` sets `NODE_MAIL_TRANSPORT` to `outbox`.
- Export requests build in the background, so an `afterEach` calls `settleInlineExports()` and then `emptyFileSandbox`. Another `afterEach` restores real timers.
- Re-proof replaces the session. The replay test therefore sends the bearer from the first response (`bearerIn(first)`), so the 422 under test comes from the spent code and not from a 401.
- The export POST returns 202 because asking is what a fresh session unlocks. The build runs behind it.
