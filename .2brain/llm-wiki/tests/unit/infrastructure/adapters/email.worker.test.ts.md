---
source: tests/unit/infrastructure/adapters/email.worker.test.ts
source_sha256: e940242aa14f92640c527f6efef3f9ced3452952cc6df6f3d3133aab6afabc73
context_sha256: a5880974b65113ad661b4b3e378ce1267e0cf705b2edafd7e3cd2f98ffce40c8
generated_at: 2026-12-14T08:57:14.333645+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/email.worker.test.ts

## Purpose
Unit tests for `handleEmailJob`, the queue consumer in `email.worker.ts`. The tests cover the worker's three-way decision for the broker: resolve `true` (ack), resolve `false` (nack without requeue, so the message goes to the dead-letter queue), or reject (nack with requeue). SMTP is mocked, so the tests check which payloads are refused and which failures are allowed to escape, not whether mail is delivered.

## Key elements
- **`mockedMailer`**: a typed handle on the mocked `sendTemplatedEmail`. `@infrastructure/adapters/mailer` is replaced with `jest.mock`.
- **`beforeEach` / `afterAll`**: `beforeEach` clears all mocks and silences `logger.warn` and `logger.error` with spies. `afterAll` restores them.
- **Re-export test**: asserts `EMAIL_QUEUE` from `email.worker` is the same value (`toBe`) as the one from `queue.ts`.
- **`handleEmailJob` tests**:
  - A valid job resolves `true`, and the mailer is called with `(job.request, 'welcome', { name: 'Ada' })`. `data` is forwarded untouched.
  - A job with no `data` calls the mailer with `{}` instead of `undefined`.
  - `it.each` over malformed payloads resolves `false`, never calls the mailer, and calls `logger.warn`. The payloads are an empty recipient, no request, no template name, an empty object, `null` and `undefined`.
  - A refused job logs `{ message: 'Invalid email job payload, discarding.', templateName }` and nothing else from the job.
  - When the mailer rejects, `handleEmailJob` rejects with the same error, so the broker requeues. It also calls `logger.error` with an object containing that `error`.

## Relationships
- **`email.worker.ts`**: the unit under test. It provides `handleEmailJob` and its re-exported `EMAIL_QUEUE`.
- **`mailer.ts`**: mocked out. Only `sendTemplatedEmail` is stubbed.
- **`queue.ts`**: supplies the canonical `EMAIL_QUEUE` for the identity check.
- **`logger.ts`**: the real `logger` is imported, and its `warn` and `error` methods are spied on to assert logging.
- **`tests/support/stub.ts`**: `asStub` builds the typed job fixture.

## Notes
- Refusing a payload that can never become valid (`false`, dead-lettered) is deliberately different from a transient failure such as an SMTP error. A transient failure must reject so the email is retried and not lost.
- The null and undefined job cases show that the worker guards the job itself, not only its fields.
- The worker forwards `data` as the producer resolved it. It does not re-resolve it, because that would render in the worker's language and not the requester's.
