---
source: tests/unit/infrastructure/adapters/mailer-message.test.ts
source_sha256: 01df80cb7f1a148edda8b179e670cc66b19ec491e5eff253354407bb3078306a
context_sha256: b227b881937cfc485548735bfbd46f1e4e09f59d039ad41234099ac763aa2455
generated_at: 2026-12-24T23:40:34.729501+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mailer-message.test.ts

## Purpose
Unit tests for the message that `sendTemplatedEmail()` builds in `src/infrastructure/adapters/mailer.ts`. They check that the message is assembled from named fields only, so a queued job can't inject fields the sender never meant to allow. Tests run end to end through `sendTemplatedEmail()` with the SMTP send mocked.

## Key elements
- `sendMailMock`: a `jest.fn()` that resolves `{ messageId: 'smtp-1' }`. It stands in for nodemailer's `sendMail`, and the tests assert on its call arguments.
- `jest.mock('nodemailer', ...)`: replaces `createTransport` with a transport that exposes only `sendMail: sendMailMock`.
- `registerFixtureMail()`: called at module load, because this test tier ships no real mail template.
- `DATA`: placeholder template data (empty strings and an empty `lines` array, with `locale: 'en'`) to satisfy `fixture.notice.ejs`. The assertions don't depend on it.
- `beforeEach`: clears all mocks and re-arms `sendMailMock`'s resolved value.
- Test cases, in `describe('sendTemplatedEmail — the message it builds')`:
  - **Forged job:** extra keys `from`, `cc`, `bcc`, `headers` and `envelope` do not reach the sent message. `from` is not the attacker's address. `to` and `subject` are kept.
  - **Thread headers:** `messageId`, `inReplyTo` and `references` (set to the `inReplyTo` value) are set when the producer names them. A plain request has no `messageId` or `inReplyTo`.
  - **No attachments:** the sent message has no `attachments` key when the request names none.
  - **Older-release job:** a job queued with `attachments` is still sent, but without that key. The test is described as a guard that stays green only while the named-field build leaves the key behind.

## Relationships
- Imports and exercises `sendTemplatedEmail` from `@infrastructure/adapters/mailer` (`src/infrastructure/adapters/mailer.ts`), the code under test.
- Imports `FIXTURE_TEMPLATE` and `registerFixtureMail` from `@tests/fixture-mail` (`tests/support/fixture-mail.ts`). They supply the stand-in template.

## Notes
- The forged and older-release jobs are held in variables rather than passed as object literals. This avoids TypeScript excess-property errors, so keys the contract doesn't name can still be passed.
- `nodemailer` is mocked, so no SMTP connection is made. The tests only inspect the first argument of each `sendMail` call.
