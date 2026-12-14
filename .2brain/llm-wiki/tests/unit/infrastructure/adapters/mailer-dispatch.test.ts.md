---
source: tests/unit/infrastructure/adapters/mailer-dispatch.test.ts
source_sha256: 8300cf8c603d647ca0aedd557e2e6acff8ca18f6becc1e61e174066ad0e55c84
context_sha256: d9e5b9c99ef553f55c041337d931c2a146c7f74c43d1a998d4cab53d8799b8ec
generated_at: 2026-12-14T08:59:52.186507+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/mailer-dispatch.test.ts

## Purpose
Unit tests for `enqueueEmail` in `src/infrastructure/adapters/mailer.ts`, covering its queue-or-send-inline dispatch. Which branch runs decides whether a mail is delivered or silently dropped, and `enqueueEmail` resolves `void` either way, so these tests are the only place the behavior is pinned down. The file proves only what the mailer does with the dispatcher's answer and which queue it names. Each `dispatchJob` outcome is proven in `job-dispatch.test.ts`.

## Key elements
- **`sendMailMock`**: stands in for the SMTP send. It is wired in through a mocked `nodemailer.createTransport`.
- **`dispatchJobMock`**: stands in for `dispatchJob` from `@infrastructure/adapters/job-dispatch`. Each test sets its outcome (`'published'`, `'held'`, `'inline'`, or a rejection).
- **Queue module mock**: `@infrastructure/adapters/queue` is mocked with `EMAIL_QUEUE = 'worker.email.send'` and `EMAIL_URGENT_QUEUE = 'worker.email.urgent'`.
- **`loggerMock`**: exposed as both `logger` and `auditLogger` through getters. Tests assert on its `debug`, `info` and `error` calls.
- **`REQUEST`, `TEMPLATE`, `DATA`**: the shared inputs. `TEMPLATE` and `DATA` come from the fixture mail support module. `REQUEST` is typed as `EmailJobPayload['request']`.
- **Test groups**:
  - *Published* (`published` or `held`):
    - The job is dispatched once and no inline send happens.
    - It uses the `worker.email.send` queue by default and the urgent queue with `{ urgent: true }`.
    - The payload carries `templateName` and the caller's `data` and has no `html` property.
    - The enqueue is logged at debug, not info.
  - *Inline* (no broker configured):
    - `dispatchJob` is still called once.
    - The mail is sent inline once, and no debug log is written.
    - The call resolves `undefined`.
    - If the SMTP send rejects, the error is logged with `template` and `email`, and the call still resolves.
  - *Dispatch rejects*: the error is logged, the call resolves, and there is no inline fallback.
  - *Mutual exclusivity*: an `it.each` table over `published`, `held` and `inline` asserts that exactly one delivery path is taken.

## Relationships
- **`src/infrastructure/adapters/mailer.ts`**: the module under test, importing `enqueueEmail`. `nodemailer`, `job-dispatch`, `queue` and `logger` are all mocked around it, while EJS rendering on the inline path runs for real.
- **`src/types/index.ts`**: provides the `EmailJobPayload` type, imported through the `@types` alias, used to type `REQUEST`.
- **`tests/support/fixture-mail.ts`**: provides `FIXTURE_TEMPLATE`, `FIXTURE_DATA` and `registerFixtureMail()`. The test calls `registerFixtureMail()` at import time because this tier ships no mail template of its own.

## Notes
- The logger mock uses getters rather than plain properties. `jest.mock` factories are hoisted, and under swc the import can run before `const loggerMock` is initialized, which would throw. A getter defers the read until property access. The other mocks are safe for the same reason, since they reach their variables from inside functions.
- `enqueueEmail` has no `isQueueEnabled()` pre-check. It always calls `dispatchJob`.
- The tests guard against duplicate delivery, where a job is both enqueued and sent inline.
- Inline sends render templates for real, so a missing template variable raises an EJS `ReferenceError` rather than producing blank output.
- The test descriptions say producers call `void enqueueEmail(...)`, which is why a rejecting dispatch is caught and logged rather than surfacing as an `unhandledRejection`.
- Some comments in the file mention behavior the assertions don't cover, such as chrome resolved by `enqueueEmail`. The assertions require `payload.data` to equal `DATA` exactly.
