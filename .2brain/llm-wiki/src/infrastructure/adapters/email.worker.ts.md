---
source: src/infrastructure/adapters/email.worker.ts
source_sha256: 6b2a5ac4c4447795ed91867581eb3e6a656fe04cc5b0082077ec89329a4b5c93
context_sha256: 0b245117ba6faf2f2bf4ad2957dab66204c19bdf4c92b25e8257a0b58af422d1
generated_at: 2026-12-14T10:31:05.787493+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/email.worker.ts

## Purpose
Queue consumer for email jobs. It takes one queued job, renders the EJS template and sends it over SMTP through the mailer. It is the consumer counterpart to `enqueueEmail` in `src/infrastructure/adapters/mailer.ts`. `consumeFromQueue` wires it up when a broker is configured. It does no locale handling, because the producer has already resolved every string before publishing.

## Key elements
- `handleEmailJob(job: Partial<EmailJobPayload>): Promise<boolean>` processes a single job.
  - It validates that `job.request.to` and `job.templateName` are present. If either is missing it logs a warning (with `templateName`) and resolves `false`.
  - Otherwise it calls `sendTemplatedEmail(job.request, job.templateName, job.data ?? {})` and resolves `true` on success.
  - If sending fails, it logs an error and rethrows.
- `EMAIL_QUEUE` is re-exported from `adapters/queue` so the worker registry can import the queue name alongside the handler.

## Relationships
- `src/infrastructure/adapters/mailer.ts` provides `sendTemplatedEmail`, which this file calls. It also holds the producer, `enqueueEmail`.
- `src/infrastructure/adapters/queue.ts` owns `EMAIL_QUEUE`. It also provides `consumeFromQueue`, which delivers jobs to the handler and retries rejections through its TTL retry queue.
- `src/infrastructure/adapters/logger.ts` provides the `logger` used for the warn and error messages.
- `src/types/index.ts` provides the `EmailJobPayload` type, imported via `@types`.
- `src/app/workers.ts` is the worker registry. The `EMAIL_QUEUE` re-export is there for it.
- `tests/unit/infrastructure/adapters/email.worker.test.ts` holds the unit tests for this file.

## Notes
- The return value and rejection mean different things:
  - `false` is a permanent refusal (missing recipient or template), so the job is dead-lettered.
  - A rejection is an SMTP fault that says nothing about the job. `consumeFromQueue` retries it through the TTL retry queue, not an immediate requeue.
- The handler takes `Partial<EmailJobPayload>` rather than the full type, because the payload crossed a broker and every field is unverified. The optional chaining narrows the type, so no type predicate is needed. A `null` job is also handled.
- The error is logged and then rethrown deliberately. The retry saves the email, and the log makes a job that keeps failing visible.
- Only `templateName` is logged on a rejected payload.
- The `eslint-disable` and `Stryker disable` comments are intentional.
