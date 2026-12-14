---
source: tests/unit/infrastructure/adapters/mailer-message.test.ts
source_sha256: ba8181adbe96471b9f70d6786b94052ded75f2fa8ba79acf0d124a2c158c7971
context_sha256: b227b881937cfc485548735bfbd46f1e4e09f59d039ad41234099ac763aa2455
generated_at: 2026-12-14T08:59:59.136940+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mailer-message.test.ts

## Purpose
Unit tests for the message that `sendTemplatedEmail()` builds in `src/infrastructure/adapters/mailer.ts`. The tests check that the message is assembled from named fields only, so a queued job cannot inject extra mail options the sender never meant to allow. They run through `sendTemplatedEmail()` with the SMTP send mocked.

## Key elements
- `sendMailMock`: a `jest.fn()` that resolves `{ messageId: 'smtp-1' }`. It stands in for nodemailer's `sendMail`, and each case inspects its call arguments.
- `jest.mock('nodemailer', ...)`: replaces `createTransport` with a transport whose `sendMail` is `sendMailMock`.
- `registerFixtureMail()`: called at module load, because this test tier ships no real mail template.
- `DATA`: placeholder template data (`locale`, `greeting`, `lines`, `total`, and so on) that `fixture.notice.ejs` needs. The assertions don't depend on it.
- `beforeEach`: clears all mocks and re-arms `sendMailMock`'s resolved value.
- Test cases in `describe('sendTemplatedEmail — the message it builds')`:
  - **Forged job:** extra keys (`from`, `cc`, `bcc`, `headers`, `envelope`) are not copied into the sent message. `from` is not the attacker's address, while `to` and `subject` are kept.
  - **Reply-To:** `replyTo` is passed through. When the request has none, it falls back to `process.env.NODE_SUPPORT_EMAIL`.
  - **Thread headers:** `messageId` and `inReplyTo` are set only when the producer supplies them. `references` is set to the `inReplyTo` value. Neither is present otherwise.
  - **Attachments:** there is no `attachments` key when the request names none.
  - **Older-release job:** a job queued with `attachments` is still sent, but without that key.

## Relationships
- `src/infrastructure/adapters/mailer.ts`: the module under test. `sendTemplatedEmail` is imported through the `@infrastructure` alias, and the `nodemailer` mock intercepts its transport.
- `tests/support/fixture-mail.ts`: provides `FIXTURE_TEMPLATE` and `registerFixtureMail()`, imported through the `@tests/fixture-mail` alias. They supply the template used in every call.

## Notes
- Forged and older-release jobs are held in variables rather than passed as literals, so the extra keys don't trigger TypeScript excess-property errors.
- The older-release attachments test is described as a guard. It stays green only while the named-field build leaves unnamed keys behind.
- The tests read the first argument of `sendMailMock.mock.calls[n]` and assert on property presence (`toHaveProperty`) as well as values.
