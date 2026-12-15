---
source: src/infrastructure/adapters/job-dispatch.ts
source_sha256: b292801868df189d0e394d992cdfe83903ae3e78bf95e28211d7d0123d3941f0
context_sha256: 2ab7730999514a942638f4aa34eb0aa4b8b6266064970eeeba6fda7c616576cb
generated_at: 2026-12-14T10:32:48.785451+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/job-dispatch.ts

## Purpose
Single entry point for producers to hand off a background job. It publishes the job to the broker, or, if a broker is configured but down, stores it in a durable fallback queue so it is neither dropped nor run on a request thread. When no broker is configured at all, it tells the caller to run the work itself.

## Key elements
- `DispatchOutcome`: type `'published' | 'held' | 'inline'`.
  - `published`: the broker confirmed the job.
  - `held`: the broker is down. The job is stored in `jobs`, and a worker drains it (`job-drain.ts`).
  - `inline`: the caller must run the work itself.
- `dispatchJob(options)`: generic over the payload type and takes `PublishOptions<TPayload>`. It returns `Promise<DispatchOutcome>`. The flow is:
  1. Call `publishToQueue`. If it returns truthy, the result is `'published'`.
  2. If `isQueueEnabled()` is false, the result is `'inline'`.
  3. Otherwise call `holdJob(queue, payload)`. On success the result is `'held'`.
  4. If `holdJob` rejects, log an error and return `'inline'`.

## Relationships
- `queue.ts`: supplies `publishToQueue`, `isQueueEnabled` and the `PublishOptions` type.
- `job-store.ts` (persistence): supplies `holdJob`, which writes the job to the durable fallback queue.
- `logger.ts`: used to log the error when the fallback store refuses a job.
- Neighbors `image.worker.ts`, `mailer.ts` and `src/modules/account/services/export.ts` are listed as related in the dependency graph. The file's header mentions mail, image decode and account export as the workloads it keeps off request threads. This file does not import them.
- `job-dispatch.test.ts` and `image.worker.test.ts` are the associated unit tests.

## Notes
- `inline` has two causes: no broker is configured, or the fallback store failed. In the second case the failure is logged and the caller is still expected to run the job, so the work is not lost.
- A broker that is configured but down never yields `inline` unless `holdJob` also fails.
- The payload must be JSON-serializable.
- The module header names `job-drain.ts` as the worker that drains held jobs. This file does not import it.
- A `Stryker disable` comment excludes the error-log call from mutation testing.
- Further background is in `docs/understand/rabbitmq.md#when-the-broker-is-down`.
