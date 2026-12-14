---
source: src/infrastructure/adapters/job-dispatch.ts
source_sha256: b292801868df189d0e394d992cdfe83903ae3e78bf95e28211d7d0123d3941f0
context_sha256: 55c7e8d54720e79409dd7f78bda1a1dd7cd235f8e91fa9be89f899670bc8814d
generated_at: 2026-12-14T07:42:16.233875+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/job-dispatch.ts

## Purpose
Single entry point for producers to hand off a background job. It publishes the job to the message broker, or, if the broker is configured but down, holds it in a durable fallback queue. This keeps a broker outage from pushing slow work (mail SMTP waits, image decodes, whole-account exports) onto web request threads.

## Key elements
- `DispatchOutcome`: type `'published' | 'held' | 'inline'`, describing where the job went.
  - `published`: the broker confirmed it.
  - `held`: the broker is down, and the job was stored for a worker to drain from `jobs` (the header names `src/infrastructure/adapters/job-drain.ts` as the drainer).
  - `inline`: the caller must run the work itself.
- `dispatchJob(options)`: generic over the payload type and takes `PublishOptions<TPayload>`. It resolves to a `DispatchOutcome`.
  1. It calls `publishToQueue`. If that reports success, it returns `published`.
  2. If `isQueueEnabled()` is false, it returns `inline`. No broker is configured, so there is nothing to hold the job for.
  3. Otherwise it calls `holdJob(queue, payload)` and returns `held`.
  4. If `holdJob` rejects, it logs an error with the queue name and the error, then returns `inline` so the work is not lost.

## Relationships
- `src/infrastructure/adapters/queue.ts`: supplies `publishToQueue`, `isQueueEnabled` and the `PublishOptions` type.
- `src/infrastructure/persistence/job-store.ts`: supplies `holdJob`, which writes the job to the durable fallback store.
- `src/infrastructure/adapters/logger.ts`: used to log the error when holding a job fails.
- `tests/unit/infrastructure/adapters/job-dispatch.test.ts`: unit tests for this module.
- `src/infrastructure/adapters/image.worker.ts`, `src/infrastructure/adapters/mailer.ts` and `tests/unit/infrastructure/adapters/image.worker.test.ts` are graph neighbors, but this file does not import them. The header cites mail and image work as examples of jobs that would otherwise run in the request.

## Notes
- `inline` has two causes: no broker configured, or the fallback store rejected the job. In both cases the caller is responsible for running the work.
- `dispatchJob` never rejects on a hold failure. The error is logged and converted to `inline`.
- A `Stryker disable` comment on the error log excludes it from mutation testing.
- Payloads must be JSON-serializable.
- See `docs/understand/rabbitmq.md#when-the-broker-is-down` for background.
