---
source: src/infrastructure/adapters/email.worker.ts
source_sha256: 6b2a5ac4c4447795ed91867581eb3e6a656fe04cc5b0082077ec89329a4b5c93
context_sha256: 0b245117ba6faf2f2bf4ad2957dab66204c19bdf4c92b25e8257a0b58af422d1
generated_at: 2026-12-14T07:40:36.901717+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/email.worker.ts

## Purpose
Consumer side of the email pipeline. It handles one queued email job by rendering the EJS template and sending it over SMTP. It is the counterpart to `enqueueEmail` in `src/infrastructure/adapters/mailer.ts` and is wired up by `consumeFromQueue` when a broker is configured. It does no locale handling: the producer has already resolved every string before publishing.

## Key elements
- `handleEmailJob(job: Partial<EmailJobPayload>): Promise<boolean>`: processes a single job.
  - Resolves `false` if `job.request.to` or `job.templateName` is missing. It logs a warning (with `templateName`) and discards the job. This is a permanent refusal, so the job is dead-lettered.
  - Otherwise calls `sendTemplatedEmail(job.request, job.templateName, job.data ?? {})` and resolves `true` on success.
  - On send failure it logs an error and rethrows.
- `EMAIL_QUEUE`: re-exported from `@infrastructure/adapters/queue` so the worker registry can get the queue name from here.

## Relationships
- `src/infrastructure/adapters/mailer.ts`: provides `sendTemplatedEmail`, which does the rendering and sending. The producer-side `enqueueEmail` lives in the same module.
- `src/infrastructure/adapters/queue.ts`: owns `EMAIL_QUEUE`, which this file re-exports. `consumeFromQueue` calls the handler and applies the retry and dead-letter behavior described below.
- `src/infrastructure/adapters/logger.ts`: provides `logger`, used for the invalid-payload warning and the send-failure error.
- `src/types/index.ts`: provides the `EmailJobPayload` type.
- `src/app/workers.ts`: the worker registry, which uses `EMAIL_QUEUE` and the handler.
- `tests/unit/infrastructure/adapters/email.worker.test.ts`: unit tests for this file.

## Notes
- The payload type is `Partial<EmailJobPayload>`, not `unknown` or the full type. The data crossed a broker, so every field is unverified until checked. The `job?.` chain is deliberate, and a null job is possible. The matching ESLint `no-unnecessary-condition` disables are intentional.
- Return value contract: `false` means permanent failure and dead-letter. A rejection means retry through `consumeFromQueue`'s TTL retry queue, not an immediate requeue. SMTP faults say nothing about the job itself, so they are not treated as permanent.
- Errors are both logged and rethrown. The retry is what saves the email, and the log keeps a repeatedly failing job visible.
- `job.data` defaults to `{}` when absent.
- The `Stryker disable` comments exclude the logger calls from mutation testing.
