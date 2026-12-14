---
source: tests/unit/i18n/email-locale.test.ts
source_sha256: 6df4e73b669da39305b5ef3f4769ab66366e17545f37e7116d9a0662c6d716e5
context_sha256: d8080401f20abf48641965770218fc5cfc351d0b39a6fba03bb741eae7038ee2
generated_at: 2026-12-14T08:56:09.384817+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/i18n/email-locale.test.ts

## Purpose
Unit tests guarding the design in which an email's language is decided by the producer, not the worker. `enqueueEmail` runs inside a request's locale (ALS) scope and must translate before publishing. The queued payload then carries finished copy, so `src/infrastructure/adapters/email.worker.ts` renders without any locale context. The tests cover both halves: the producer resolves in the right language, and the worker ignores the ambient locale.

## Key elements
- **`sendMailMock`**: replaces SMTP by mocking the `nodemailer` package's `createTransport`, not the repo's `sendTemplatedEmail` wrapper.
- **`publishToQueueMock` / `isQueueEnabledMock`**: stand in for `@infrastructure/adapters/queue`.
- **`registerFixtureMail()`**: called at module load, because this tier ships no mail template of its own.
- **`REQUEST`**: a minimal `EmailJobPayload['request']`.
- **`SUBJECT`, `BODY`, `FOOTER`**: expected en/it strings taken from the notes module's English and Italian locale dictionaries (`@modules/notes/locales`). `FOOTER.it` interpolates `{{maximum}}` with `FIXTURE_BODY_MAXIMUM`.
- **`asHtml`**: escapes `'` to `&#39;` to match EJS `<%= %>` output.
- **`jobFor(locale)`**: builds a job from the fixture builder's output, with no locale added.
- **`sentHtml()`**: returns the HTML handed to the mocked `sendMail`.
- **Producer suite** (`enqueueEmail`):
  - The published payload contains finished Italian text.
  - The payload has no `locale` property. `data.locale` is still `'it'`, as the printed `<html lang>` value.
  - An ambient `runWithLocale('en')` does not override the locale argument.
- **Worker suite** (`handleEmailJob`):
  - Renders Italian and English jobs correctly, including `<html lang="it"`.
  - Ignores a wrong ambient locale.
  - Returns `false` (nack/discard) for a job with no recipient or no template.
  - Rejects on an SMTP failure so the job is retried.

## Relationships
- `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`, with `context.ts` behind it): supplies `runWithLocale`, used to set a deliberately misleading ambient locale.
- `src/types/index.ts`: provides the `EmailJobPayload` type.
- `tests/support/fixture-mail.ts` (imported as `@tests/fixture-mail`): provides `registerFixtureMail`, `fixtureNoticeEmail`, `FIXTURE_TEMPLATE` and `FIXTURE_BODY_MAXIMUM`.
- Modules under test, imported dynamically: `@infrastructure/adapters/mailer` (`enqueueEmail`) and the email worker (`handleEmailJob`).
- The notes module's locale dictionaries (`@modules/notes/locales`): the source of the expected copy.

## Notes
- The mailer and worker are loaded with `await import(...)` inside each test, after the `jest.mock` calls.
- The mocks are named `*Mock`, so `jest.mock` factories can reference them.
- Assertions check the copy (HTML and subject), not how the transport was called.
- A refused SMTP send must reject rather than return `false`. Returning `false` would dead-letter the job.
