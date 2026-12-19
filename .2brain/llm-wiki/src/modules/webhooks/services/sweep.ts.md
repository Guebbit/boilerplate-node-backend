---
source: src/modules/webhooks/services/sweep.ts
source_sha256: 59112d553c8694233f21c9f570a52f397a5c08bd44c8d77924efb8ec93666ff8
context_sha256: 845ff027d46a48c2ada99019fbaf2416072278d27b1c737a49abacdf7dbb3dcf
generated_at: 2026-12-19T06:26:39.110414+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/sweep.ts

## Purpose
Implements the webhook retry sweep. It finds deliveries that are due for another attempt, including `in_flight` rows whose lease has expired, and either publishes them to the queue or sends them directly. This is the "degrade, don't drop" path. It runs away from the request, so a slow subscriber never slows the API.

## Key elements
- `sweepDueWebhookDeliveries()` is the cron job (`sweep:webhook-retries`, per minute). It publishes each due row without claiming it, so a worker sends it. With no broker configured, it sends the row itself.
- `sendDueWebhookDeliveries()` is the worker's `fallbackSweep` while the broker is down. It sends each due row directly.
- `sweepWith(handle)` loads up to `SWEEP_BATCH_LIMIT` (200) due rows, logs the count, and processes them with `handle`.
- `handleInGroups` processes rows in groups of `INLINE_CONCURRENCY` (5) with `Promise.allSettled`. Each group settles before the next starts. Failures are logged as a count, and the failed row is left for the next sweep.
- `publishOrSend` calls `enqueueDeliveryAttempt`. It sends the row inline only if publishing failed and `isQueueEnabled()` is false.
- `send` calls `processDeliveryJob({ deliveryId })`, the same claim path a queue consumer uses.

## Relationships
- `src/modules/webhooks/repository.ts` supplies `webhookDeliveryRepository`, whose `findDue` loads the due rows. The lease design there is what makes a repeated publish safe.
- `src/modules/webhooks/services/attempt.ts` supplies `processDeliveryJob`, which does the claim and the HTTP attempt.
- `src/modules/webhooks/services/enqueue.ts` supplies `enqueueDeliveryAttempt`, which publishes the row to the queue.
- `src/infrastructure/adapters/queue.ts` supplies `isQueueEnabled`, which decides whether an unpublished row is sent inline or left for a worker.
- `src/infrastructure/adapters/logger.ts` is used for the sweep and failure logs.
- `src/modules/webhooks/model.ts` supplies the `WebhookDeliveryDocument` type.
- `src/modules/webhooks/services/index.ts` and `src/modules/webhooks/jobs.ts` are not imported by this file. Going by the header comments, they are the likely places where the cron job and the worker's `fallbackSweep` are wired to these exports. The file content doesn't confirm that.
- `src/modules/webhooks/tests/integration/sweep.test.ts` covers this file.

## Notes
- If a broker is configured but down, the cron sweep deliberately leaves the rows alone. Workers send them through `sendDueWebhookDeliveries`, and sending from the cron too would double every delivery.
- Publishing is safe to repeat. Only a worker, an admin replay, or a sweep's own inline send claims a row. Whichever claim lands first makes the one real HTTP attempt, and other copies find a live lease.
- Webhooks never write a `jobs` row. The delivery row is the durable store.
- `INLINE_CONCURRENCY` matches the consumer's `prefetch` in the webhooks module's `module.ts`. Groups run in sequence, so a dead endpoint's hard timeout can't stack up past the sweep's own minute.
