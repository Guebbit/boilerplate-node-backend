---
source: tests/unit/infrastructure/adapters/mailer-dispatch.test.ts
source_sha256: ad78d70be1ffcae6e898b13ca1ecd714ad7da5567f25fb05a81afa006ea12dd3
context_sha256: 41d3f3cb96354ce29b1074114a93a44cb0188c42f4f990ad4ac5c924bf1b7c27
generated_at: 2026-12-19T06:34:42.587445+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mailer-dispatch.test.ts

## Purpose
Unit tests for `enqueueEmail` in `src/infrastructure/adapters/mailer.ts`, specifically its queue-or-send-inline dispatch. `enqueueEmail` resolves `void` on every path, so a dropped email is invisible to callers. These tests pin down what the mailer does with each answer from `dispatchJob` and which queue it names. They do not test `dispatchJob` itself, whose contract is covered elsewhere.

## Key elements
- **Mocks**
  - `nodemailer`: `createTransport` returns `{ sendMail: sendMailMock }`.
  - `@infrastructure/adapters/job-dispatch`: `dispatchJob` forwards to `dispatchJobMock`.
  - `@infrastructure/adapters/queue`: stubs `EMAIL_QUEUE` as `worker.email.send` and `EMAIL_URGENT_QUEUE` as `worker.email.urgent`.
  - `@infrastructure/adapters/logger`: exposes `loggerMock` through getters, as both `logger` and `auditLogger`.
- **Fixtures**: `REQUEST` (an `EmailJobPayload['request']`), `TEMPLATE` (`account.reset-request`), and `DATA` (EJS `Data` holding every variable the template uses).
- **`published` or `held` suite**
  - It checks the job is published once and no inline send happens.
  - It checks the queue is `worker.email.send` by default and `worker.email.urgent` with `{ urgent: true }`.
  - It checks the payload carries `templateName` and `data` equal to `DATA`, with no `html` property.
  - It checks the enqueue is logged at `debug`, not `info`.
- **`inline` suite**
  - `dispatchJob` is still always called.
  - The email is sent via `sendMail`.
  - Nothing is logged at debug.
  - The promise resolves `undefined`.
  - If the SMTP send rejects, the error is logged with `template` and `email`, and the promise still resolves.
- **Rejecting dispatch suite**: if `dispatchJob` rejects, `enqueueEmail` logs the error and resolves, with no inline fallback.
- **Mutual-exclusivity `it.each`**: `published` and `held` give 0 inline sends, and `inline` gives 1.

## Relationships
- Imports `enqueueEmail` from `@infrastructure/adapters/mailer` (`src/infrastructure/adapters/mailer.ts`), the only unit under test.
- Imports the `EmailJobPayload` type from `@types` (`src/types/index.ts`) to type `REQUEST`.
- The other mocked modules (`job-dispatch`, `queue`, `logger`, `nodemailer`) are mailer dependencies, replaced so the mailer's handling of their answers can be asserted.

## Notes
- The file starts with a `// requires-module: account` marker.
- The logger mock uses getters on purpose. `jest.mock` factories are hoisted and may run before `loggerMock` is initialised, depending on whether the transform is TypeScript or swc. Reading `loggerMock` directly would throw `Cannot access 'loggerMock' before initialization`.
- The inline cases render the template for real, and only SMTP is mocked. A missing template variable therefore raises an EJS ReferenceError instead of producing a blank line.
- `enqueueEmail` is expected to swallow failures from both the dispatcher and the inline send. Producers call it as `void enqueueEmail(...)`, so a rejection would otherwise become an `unhandledRejection`.
- Some comments in the file contradict each other about the `data` payload. One says "plus the chrome `enqueueEmail` resolves", the next says "exactly what the caller passed". The assertion is `toEqual(DATA)`.
