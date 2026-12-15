---
source: tests/unit/infrastructure/adapters/email.worker.test.ts
source_sha256: e940242aa14f92640c527f6efef3f9ced3452952cc6df6f3d3133aab6afabc73
context_sha256: a5880974b65113ad661b4b3e378ce1267e0cf705b2edafd7e3cd2f98ffce40c8
generated_at: 2026-12-14T13:39:00.225227+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/email.worker.test.ts

## Purpose
Unit tests for `handleEmailJob`, the email queue consumer. They check the worker's three-way decision for the broker: resolve `true` (ack), resolve `false` (nack without requeue, so the job goes to the dead-letter queue), or reject (nack with requeue). SMTP is mocked, so the tests cover which payloads are refused and which failures are allowed to escape. They don't cover delivery.

## Key elements
- **`mockedMailer`**: a typed handle on the `sendTemplatedEmail` mock. `jest.mock` replaces the whole `mailer` module with `{ sendTemplatedEmail: jest.fn() }`.
- **`beforeEach` / `afterAll`**: clear all mocks and silence the logger's `warn` and `error` methods with spies. `afterAll` restores all mocks.
- **`re-exports the email queue unchanged`**: asserts with `toBe` that the worker's re-exported `EMAIL_QUEUE` is the same value as the one in `queue.ts`.
- **`sends the job and acks it`**: a valid job resolves `true`. The mailer is called with `(job.request, templateName, data)`, and `data` is forwarded untouched.
- **`defaults absent template data…`**: a job with no `data` calls the mailer with `{}`, not `undefined`.
- **`refuses a job with %s, without sending`** (`it.each`): covers these malformed payloads:
  - empty recipient
  - missing request
  - missing template name
  - empty object
  - `null`
  - `undefined`

  Each resolves `false`, never calls the mailer, and logs a warning.
- **`logs the template name of a refused job…`**: the warning is exactly `{ message: 'Invalid email job payload, discarding.', templateName }`. The rest of the payload isn't logged.
- **`lets a failed send reject…`**: when the mailer rejects, `handleEmailJob` rejects with the same error, so the broker requeues. The logger's error method is called with an object containing that `error`.

## Relationships
- **`email.worker.ts`**: the subject under test. It supplies `handleEmailJob` and a re-exported `EMAIL_QUEUE`.
- **`mailer.ts`**: its `sendTemplatedEmail` is mocked out, and the tests assert on its calls.
- **`queue.ts`**: the source of `EMAIL_QUEUE`, which the re-export test compares against.
- **`logger.ts`**: the `logger` object is imported and its `warn` and `error` methods are spied on to check what gets logged.
- **`tests/support/stub.ts`**: `asStub` builds the typed job fixture without constructing a full job object.

## Notes
- The `it.each` cases cast malformed input to the job type. This models payloads from older producers or hand-published messages.
- A rejection is deliberately not turned into `false`. A transient SMTP failure should be retried, not dead-lettered. The comments name `consumeFromQueue` as the code that requeues a rejection.
- The `jest.mock` call comes after the `logger` import but before the other imports. The `mailer` mock is registered before `email.worker` is imported.
