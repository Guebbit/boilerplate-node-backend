---
source: src/modules/account/tests/integration/urgent-mail.test.ts
source_sha256: e278bbfaedc6708198400a3332b7d7dcb03fe2297e023c0e9194ec0b95673089
context_sha256: 5d4c53d6a229a7b30c80911cd0d3d19eb3c15320b31312c27fb2473837aec9b1
generated_at: 2026-12-14T11:37:59.149355+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/urgent-mail.test.ts

## Purpose
Integration test that pins down which account mails are queued on the urgent queue and which stay on the ordinary one. Exactly five mails are urgent because a person is waiting on a screen for them: the verification link, the password-reset link, a two-factor code, the export-ready link (covered in `export.test.ts`, not here) and the account-deletion link. All other mails, such as the undo notice and the restore confirmation, must stay non-urgent.

## Key elements
- `mockOutbox`: in-memory array recording each queued mail (`to`, `template`, `data`, `urgent`).
- `jest.mock('@infrastructure/adapters/mailer', ...)`: keeps the real module but replaces `enqueueEmail` with a mock. The mock pushes into `mockOutbox` and sets `urgent` to `options?.urgent === true`.
- `urgentOf(template)`: returns the `urgent` flag of the first outbox mail with that template, or `undefined` if none was queued.
- `beforeEach`: sets `NODE_MAIL_TRANSPORT` to `outbox` and clears `mockOutbox`.
- Urgent suite, with the template each case asserts:
  - Email-change request: `account.verify-request`.
  - Password reset: `account.reset-request`. It waits with `eventually` first.
  - Email 2FA setup: `account.two-factor-code`.
  - Account deletion: `account.deletion-scheduled`.
- Non-urgent suite:
  - `account.email-change-notice`, sent to the old address on an email change.
  - `account.restored`, sent after a restore. The test takes the token from the `linkUrl` hash fragment of the `account.deletion-scheduled` mail, then clears the outbox before calling `POST /account/restore`.

## Relationships
- `@tests/http` (`tests/support/http.ts`): provides `api()` for requests and `loginBearer()` for auth headers.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): `setupTestDb()` prepares the database.
- `@tests/environment` (`tests/support/environment.ts`): `setEnvironment()` sets the mail transport.
- `@tests/eventually` (`tests/support/eventually.ts`): polls until the password-reset mail has been queued.
- `@modules/users/tests/factories`: `createUser`, `PLAIN_PASSWORD` and `userRepository`, the last backed by `src/modules/users/repository.ts`. Used to create users, including a password-less one.
- `@modules/account/tests/factories`: `mintSession` creates a session with `amr: ['google']` for the 2FA test.
- `tests/support/api.ts` is a graph neighbor, but this file does not import it directly.
- It mocks the mailer adapter in `@infrastructure/adapters/mailer`.

## Notes
- The 2FA test uses an account with no password, as in `code-delivery.contract.test.ts`, so arming needs no step-up.
- The deletion and restore tests log in through `/account/login` with `PLAIN_PASSWORD`. The email-change tests use `loginBearer`.
- Only the password-reset test waits with `eventually`. The others assert right after the request returns.
- The token for the restore test is read from the URL hash, not the query string.
