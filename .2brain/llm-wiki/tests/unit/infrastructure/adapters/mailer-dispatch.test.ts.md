---
source: tests/unit/infrastructure/adapters/mailer-dispatch.test.ts
generated_at: 2026-12-14T13:42:01.680944+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mailer-dispatch.test.ts

## Purpose
Unit tests for `enqueueEmail` in `src/infrastructure/adapters/mailer.ts`, covering its queue-or-send-inline dispatch. The branch taken decides whether a password-reset email is delivered or silently dropped, and `enqueueEmail` resolves `void` either way. The file proves what the mailer does with `dispatchJob`'s answer and which queue it names. It does not test the dispatcher itself.

## Key elements
- **`sendMailMock`**: replaces the nodemailer transport's `sendMail`. It resolves `{ messageId: 'smtp-1' }` and is reset in `beforeEach`.
- **`dispatchJobMock`**: replaces `dispatchJob` from `@infrastructure/adapters/job-dispatch`. Each case sets the outcome it returns: `'published'`, `'held'` or `'inline'`.
- **Queue mock**: `@infrastructure/adapters/queue` is mocked with `EMAIL_QUEUE = 'worker.email.send'` and `EMAIL_URGENT_QUEUE = 'worker.email.urgent'`.
- **`loggerMock`**: exposed as both `logger` and `auditLogger`, through getters.
- **Fixtures**: `REQUEST` (an `EmailJobPayload['request']`), `TEMPLATE` (`'account.reset-request'`) and `DATA` (EJS `Data` holding the finished copy the template interpolates).
- **Test groups**:
  - **Published or held**:
    - The job is published, and no inline send happens.
    - The default queue is `worker.email.send`. `{ urgent: true }` selects `worker.email.urgent`.
    - A `'held'` answer does not send inline.
    - The payload carries `templateName` and `data` equal to `DATA`, with no `html` property.
    - The enqueue is logged once at debug and never at info.
  - **Inline**:
    - `dispatchJob` is still called.
    - The email is sent inline.
    - Nothing is logged at debug.
    - The call resolves `undefined`.
    - If the SMTP send rejects, the error is logged with `template` and `email` and the call still resolves.
  - **Rejecting dispatch**: if `dispatchJob` rejects, `enqueueEmail` logs the error, resolves, and makes no inline attempt.
  - **Mutual exclusion**: an `it.each` table over the three outcomes checks that exactly one delivery path is taken.

## Relationships
- **`src/infrastructure/adapters/mailer.ts`**: the module under test, imported as `enqueueEmail`. It is imported after the `jest.mock` calls.
- **`src/types/index.ts`**: supplies the `EmailJobPayload` type, imported through `@types` for the `REQUEST` shape. It is a type-only import.

## Notes
- The file is tagged `// requires-module: account`.
- The logger mock uses getters on purpose. `jest.mock` is hoisted, and under swc the factory can run before `const loggerMock` is initialised, which would throw `Cannot access 'loggerMock' before initialization`. A getter defers the read until property access. The `sendMail` and `dispatchJob` mocks are safe for the same reason, because each reaches its variable from inside a function.
- The mocked modules are `nodemailer`, `@infrastructure/adapters/job-dispatch`, `@infrastructure/adapters/queue` and `@infrastructure/adapters/logger`.
- Only the SMTP transport is mocked, so inline paths render the EJS template for real. A variable missing from `DATA` therefore raises an EJS `ReferenceError` instead of a blank line.
- There is deliberately no `isQueueEnabled()` pre-check in the mailer. `dispatchJob` makes the three-way decision. Comments in the file say that `job-dispatch.test.ts` proves each `dispatchJob` outcome and that `queue.test.ts` covers the no-broker half of the contract.
- Producers call `void enqueueEmail(...)`. The catch on a rejecting dispatch exists to avoid an `unhandledRejection` with no request id.
