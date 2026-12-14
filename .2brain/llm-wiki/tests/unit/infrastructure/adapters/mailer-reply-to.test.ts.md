---
source: tests/unit/infrastructure/adapters/mailer-reply-to.test.ts
source_sha256: 159b829563f733fc4ab5fd6c0c7a7f136f08a25e7585d37f4bbb32c7d30adcc6
context_sha256: 77880cfb33bef143c21253a3f746da0cf6eeb24b1db5d40ba8da2bf8ce2aae10
generated_at: 2026-12-14T09:00:06.110808+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mailer-reply-to.test.ts

## Purpose
Unit tests for the `Reply-To` rule in `src/infrastructure/adapters/mailer.ts`. A mail with no `replyTo` gets the support address, a named `replyTo` is kept, and `noReplyTo` sends no header at all. The no-header case covers mails whose replies must reach nobody, such as the link-only mail to a help-desk mailbox.

## Key elements
- `sendMailMock`: a `jest.fn()` resolving `{ messageId: 'smtp-1' }`. It stands in for the SMTP send. `nodemailer` is mocked via `jest.mock` so `createTransport()` returns `{ sendMail: sendMailMock }`.
- `registerFixtureMail()`: called at module load. This test tier ships no mail template, so the fixture template stands in.
- `DATA`: placeholder template data (locale `'en'`, empty strings, empty `lines`) that satisfies `fixture.notice.ejs`. The tests don't assert on it.
- `beforeEach`: clears mocks, re-arms `sendMailMock`'s resolved value, and sets `NODE_SUPPORT_EMAIL` to `desk@example.com` through `setEnvironment`.
- `sentFor(request)`: calls `sendTemplatedEmail(request, FIXTURE_TEMPLATE, DATA)` and resolves to the first argument that `sendMail` received.
- `describe('Reply-To')` has three cases:
  - With no `replyTo`, the message has `replyTo: 'desk@example.com'`.
  - A named `replyTo` (`ada@example.com`) is kept.
  - With `noReplyTo: true` beside a named `replyTo`, the message has no `replyTo` property at all.

## Relationships
- `src/infrastructure/adapters/mailer.ts`: the unit under test. The file imports `sendTemplatedEmail` from it and inspects the message it passes to the mocked transport.
- `tests/support/environment.ts`: supplies `setEnvironment` (imported as `@tests/environment`). It sets `NODE_SUPPORT_EMAIL`, the fallback address.
- `tests/support/fixture-mail.ts`: supplies `FIXTURE_TEMPLATE` and `registerFixtureMail`, which provide the template for sends.

## Notes
- The `setEnvironment` import comes before the `nodemailer` mock and the mailer import. The ordering is probably deliberate, so the environment is set before the mailer loads, but the file doesn't say so.
- The `noReplyTo` test uses `not.toHaveProperty('replyTo')`, so the key must be absent. A `replyTo: undefined` would not satisfy it.
- `sentFor` reads `mock.calls[0][0]`, which relies on `jest.clearAllMocks()` in `beforeEach` to reset the call list between tests.
