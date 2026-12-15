---
source: tests/unit/infrastructure/adapters/mailer-reply-to.test.ts
source_sha256: caf90540a5cb5599cba5c3eafda0e548b58c5d4c779a6860b97bed02ce0d5a21
context_sha256: 9ab94cc980b4fbd5afb49a431a811aeaf126fbc4e51490c0eea99ac2afb88d88
generated_at: 2026-12-14T13:42:14.862136+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mailer-reply-to.test.ts

## Purpose
Unit tests for the `Reply-To` rule in `sendTemplatedEmail` (`src/infrastructure/adapters/mailer.ts`). They check three cases. A mail with no `replyTo` falls back to the support address. A named `replyTo` is kept. `noReplyTo` sends no header at all, for mails whose replies must reach nobody, such as a link-only mail to a help-desk mailbox.

## Key elements
- `sendMailMock`: a `jest.fn()` that resolves `{ messageId: 'smtp-1' }`. It replaces the SMTP send, and the tests assert on how it was called.
- `jest.mock('nodemailer', ...)`: `createTransport` returns an object whose `sendMail` is `sendMailMock`, so no real transport is created.
- `DATA`: placeholder template data (empty strings and an empty `lines` array, with `locale: 'en'`). It is what the `account.reset-confirm` template needs, and the assertions don't depend on it.
- `beforeEach`: clears mocks, re-arms `sendMailMock`'s resolved value, and sets `NODE_SUPPORT_EMAIL` to `desk@example.com` through `setEnvironment`.
- `sentFor(request)`: helper that calls `sendTemplatedEmail(request, 'account.reset-confirm', DATA)`. It returns the first argument passed to `sendMail`.
- Test cases in `describe('Reply-To')`:
  - No `replyTo` gives `replyTo: 'desk@example.com'`.
  - A named `replyTo` is kept (`ada@example.com`).
  - `noReplyTo: true` leaves the sent message without a `replyTo` property, even when `replyTo` is also named.

## Relationships
- `src/infrastructure/adapters/mailer.ts`: the module under test. It supplies `sendTemplatedEmail`, and the test imports it after the `nodemailer` mock is registered.
- `tests/support/environment.ts`: the test imports `setEnvironment` from it (via the `@tests/environment` alias) to set `NODE_SUPPORT_EMAIL`.

## Notes
- The file starts with a `// requires-module: account` marker comment. Presumably this marks a module dependency for the test suite, but the file doesn't say how it is used.
- The `nodemailer` mock is declared before `mailer` is imported, so the mock is in place when `mailer` loads.
- The tests use the real `account.reset-confirm` template name, so `sendTemplatedEmail` is called with that template and `DATA`.
