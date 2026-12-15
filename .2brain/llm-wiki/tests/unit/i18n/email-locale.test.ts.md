---
source: tests/unit/i18n/email-locale.test.ts
generated_at: 2026-12-14T13:37:57.900430+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/i18n/email-locale.test.ts

## Purpose
Unit tests that guard where an email's language is decided. A request's locale lives in an ALS store, but `enqueueEmail` puts the job on a queue that the email worker drains later, possibly in another process with no store. The design is that the producer translates while the request is alive, so the payload carries finished copy and the worker is language-blind. These tests check both halves.

## Key elements
- **`sendMailMock`**: replaces SMTP. It is injected by mocking the `nodemailer` package's `createTransport`, not the repo's `sendTemplatedEmail` wrapper.
- **`publishToQueueMock` / `isQueueEnabledMock`**: stand in for `@infrastructure/adapters/queue`. The queue-enabled flag defaults to `true`.
- **`REQUEST`**: a minimal `EmailJobPayload['request']`, with `to` and `subject`.
- **`BODY`**: the English and Italian `reset-confirm` body strings, read from the account locale JSON files.
- **`jobFor(locale)`**: builds a job the way `enqueueEmail` would publish it. It uses `resetConfirmEmail(locale, 'Ada')` output (template and data) unmodified, and no locale is attached.
- **`sentHtml()`**: returns the HTML handed to the mocked `sendMail`.
- **Producer tests** (`enqueueEmail`):
  - The queued payload holds the finished Italian body and subject.
  - The payload has no top-level `locale`. `data.locale` is `'it'`, which is the `<html lang>` value, and the footer is already translated.
  - An ambient `runWithLocale('en', …)` does not override the locale argument.
- **Worker tests** (`handleEmailJob`):
  - An Italian job renders the Italian body with `<html lang="it"`, and `handleEmailJob` returns `true`.
  - An English job renders the English body.
  - A job run inside the wrong ambient locale (`en`) is still sent in Italian.
  - A job with no recipient or no template resolves to `false` and sends nothing.
  - A rejected SMTP send rejects out of `handleEmailJob`, so the job is retried and not dead-lettered.

## Relationships
- `src/infrastructure/i18n/index.ts` (with the ALS store in `context.ts`): provides `runWithLocale`, used to set a deliberately conflicting ambient locale.
- `src/modules/account/emails.ts`: provides `resetConfirmEmail`, the builder that resolves copy for a given locale. The tests use it both to produce enqueue arguments and to build worker jobs.
- `src/types/index.ts`: provides the `EmailJobPayload` type.
- The account locale JSON files (`en.json`, `it.json`) supply the expected strings.
- `enqueueEmail` (from `@infrastructure/adapters/mailer`) and `handleEmailJob` (from `@infrastructure/adapters/email.worker`) are the code under test. Both are imported dynamically inside each case, after the mocks are in place.

## Notes
- The dynamic `await import(...)` calls inside each test follow the `jest.mock` setup.
- The first producer test passes a subject taken from the builder. The other two pass `REQUEST` with its placeholder subject `'ignored'`.
- The worker's nack contract is that `false` means unprocessable and is discarded, while a thrown rejection means retry. The test comments refer to the worker's own docblock for this.
