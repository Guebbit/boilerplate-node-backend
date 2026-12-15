---
source: tests/unit/infrastructure/adapters/mailer-message.test.ts
source_sha256: 393441f10fed5bc2c3a6008dbe77b13d0f8108ef469700128b1908221ee7f8da
context_sha256: 54f5e16d14b5f6e737faea83c12e7509879b5d815daaab94a2d48a800853cad3
generated_at: 2026-12-14T13:42:08.151718+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mailer-message.test.ts

## Purpose
Unit tests for the message that `sendTemplatedEmail()` builds in `src/infrastructure/adapters/mailer.ts`. The tests check that the message is assembled from a fixed set of named fields. A queued job therefore cannot inject extra mail options. Each test calls `sendTemplatedEmail()` end to end with the SMTP send mocked. The file is marked `// requires-module: account`.

## Key elements
- `sendMailMock`: a `jest.fn()` that resolves `{ messageId: 'smtp-1' }`. `jest.mock('nodemailer')` makes `createTransport()` return a transport whose `sendMail` is this mock. Each test reads the options passed to it via `mock.calls`.
- `DATA`: placeholder template data (empty strings and an empty `lines` array) for the `account.reset-confirm` template. The tests don't assert on it.
- `beforeEach`: clears all mocks and re-arms the resolved value.
- Test cases in `describe('sendTemplatedEmail — the message it builds')`:
  - **Forged job**: a job carrying `from`, `cc`, `bcc`, `headers` and `envelope` is sent. `from` must not be the attacker's address. `to` and `subject` pass through. `cc`, `bcc`, `headers` and `envelope` must be absent from the sent message.
  - **Reply-To**: an explicit `replyTo` is passed through. When none is given, `replyTo` is `process.env.NODE_SUPPORT_EMAIL`.
  - **Thread headers**: `messageId` and `inReplyTo` are set when given, and `references` is set to the `inReplyTo` value. None of them are set when the request omits them.
  - **No attachments key**: `attachments` is absent when the request names none.
  - **Older-release job**: a job that still carries `attachments` is sent, and the sent message has no `attachments` key.

## Relationships
- Imports `sendTemplatedEmail` from `@infrastructure/adapters/mailer` (`src/infrastructure/adapters/mailer.ts`), the only unit under test.
- It mocks `nodemailer`, which the mailer uses for transport. No real SMTP connection is made.

## Notes
- The forged and older-release jobs are held in variables. This avoids TypeScript excess-property errors on keys the contract doesn't name.
- The older-release test is described as a guard. It passes only while the named-field build leaves `attachments` behind.
