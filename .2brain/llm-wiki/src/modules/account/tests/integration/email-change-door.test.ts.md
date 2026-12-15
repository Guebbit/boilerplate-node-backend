---
source: src/modules/account/tests/integration/email-change-door.test.ts
source_sha256: 810733b365cc264582ec18eb4b73a3e070eb13c1582e87cc9ca8e1ea35bc1820
context_sha256: 6a75e610a4e167f97bfa875130e92882613c54d1716a5c076c0a5b6777cfed5d
generated_at: 2026-12-14T11:30:10.988601+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/email-change-door.test.ts

## Purpose
Integration tests for `POST /account/email-change`, the single entry point for starting an email address change. They pin the unconditional step-up (fresh login required), the repeat-request rules (current, pending, replaced, taken), the two mails sent, the audit row written, and that `PUT`/`PATCH /account` no longer accept an `email`. The armed-account `otp` proof is covered elsewhere, in `step-up-otp.test.ts`.

## Key elements
- **Audit port mock**: `jest.mock` of `@infrastructure/observability/audit` using `auditPortMock()` from `tests/support/ports.ts`. The port is replaced, not spied on.
- **Mailer mock and `mockOutbox`**: `enqueueEmail` is mocked to push `{ to, template }` into an array. The rest of the mailer module stays real. The outbox is cleared in `beforeEach`.
- **`mailsTo(to, template)`**: counts queued mails of a template sent to an address.
- **`requestChange(bearer, email)`**: sends `POST /account/email-change` with a bearer token.
- **`pendingOf(userId)`**: reads the stored `pendingEmail` through `userRepository.findByIdWithCredentials`.
- **`describe('POST /account/email-change')`** covers:
  - Success: 200, the address is parked as `pendingEmail`, `account.email-change-notice` goes to the old address, `account.verify-request` goes to the new one, and an audit event with outcome `success` is emitted.
  - A stale "sensitive" session gets 401 `REAUTH_REQUIRED` even without a second factor. Nothing is saved or mailed.
  - No session gets 401.
  - The current address, matched case-insensitively, gets 409 `EMAIL_ALREADY_CURRENT`.
  - The pending address gets 409 `EMAIL_CHANGE_ALREADY_PENDING` and no mail.
  - A different address after 61 s (frozen clock) replaces the pending one and sends both mails again.
  - A different address within the minute gets 429 `EMAIL_CHANGE_TOO_SOON`, and the original pending address is kept.
  - An address held by another account gets 409 `EMAIL_ALREADY_USED`.
  - Bodies `{}`, an invalid address, and an extra key each get 422 (`it.each`).
- **`describe('PUT and PATCH /account no longer take an email')`**: both methods return 422 when an `email` is sent. The PATCH case also checks that no pending email was stored.

## Relationships
- `src/modules/account/audit.ts`: supplies the account audit actions constant used for the audit assertion on the requested-change event.
- `src/infrastructure/observability/audit.ts`: the audit port, replaced by a mock. Its emit function is watched through `observePort` to check the emitted events.
- `src/modules/users/tests/factories.ts`: provides `createUser` and `userRepository`.
- `src/modules/users/repository.ts`: the repository behind `userRepository`, used to read `pendingEmail`.
- `tests/support/http.ts`: provides `api`, `loginBearer` and `staleBearerFor`.
- `tests/support/setup-test-db.ts`: `setupTestDb()` sets up the test database.
- `tests/support/environment.ts`: `setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox' })` runs before each test.
- `tests/support/clock.ts`: `freezeDate` and `advanceDate` drive the one-minute rule.
- `tests/support/ports.ts`: provides `observePort` and `auditPortMock`.
- `tests/support/api.ts` is listed as a graph neighbor. This file does not import it directly, and the `@tests/http` import may reach it.

## Notes
- Imports use the `@tests/...`, `@infrastructure/...` and `@modules/...` aliases, except `../../audit`, which is relative.
- The 61 s advance in the replace test shows the repeat window is one minute.
- Real timers are restored after each test.
- Both mail assertions check the mock outbox, so the real transport is not exercised.
