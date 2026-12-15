---
source: src/modules/webhooks/services/sweep.ts
generated_at: 2026-12-14T12:41:48.746061+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/sweep.ts

## Purpose
Implements the webhook retry sweep. It finds deliveries due for another attempt, including stranded `in_flight` rows whose lease has expired, and either publishes them to the queue or sends them directly. It runs away from the request path, so a slow subscriber never slows the API. This follows the mailer's "degrade, don't drop" rule.

## Key elements
- `sweepDueWebhookDeliveries()`: the cron job (`sweep:webhook-retries`, per minute). It publishes each due row without claiming it, so a worker sends it. It sends the row itself only when no broker is configured.
- `sendDueWebhookDeliveries()`: the worker's `fallbackSweep` while the broker is down. It sends each due row itself through `processDeliveryJob`.
- `sweepWith(handle)`: loads up to `SWEEP_BATCH_LIMIT` (200) due rows via `webhookDeliveryRepository.findDue`, logs the count, and handles them in groups.
- `handleInGroups(rows, handle)`: processes rows in groups of `INLINE_CONCURRENCY` (5). Each group is settled with `Promise.allSettled` before the next starts. Failures are logged as an aggregate count (`failed`, `of`) and do not abort the sweep.
- `publishOrSend(delivery)`: calls `enqueueDeliveryAttempt`. If that returns falsy and `isQueueEnabled()` is false, it calls `send`.
- `send(delivery)`: calls `processDeliveryJob({ deliveryId })` and discards the result.

## Relationships
- `src/modules/webhooks/repository.ts`: `webhookDeliveryRepository.findDue` supplies the rows. The lease and claim design lives there.
- `src/modules/webhooks/services/attempt.ts`: `processDeliveryJob` does the claim and the single real HTTP attempt. It is the same function a queue consumer runs.
- `src/modules/webhooks/services/enqueue.ts`: `enqueueDeliveryAttempt` publishes a row to the broker.
- `src/infrastructure/adapters/queue.ts`: `isQueueEnabled()` distinguishes "no broker configured" from "broker configured but down".
- `src/infrastructure/adapters/logger.ts`: logs the sweep count and failures.
- `src/modules/webhooks/model.ts`: supplies the `WebhookDeliveryDocument` type.
- `src/modules/webhooks/services/index.ts` and `src/modules/webhooks/jobs.ts` are presumably where these exports are re-exported and scheduled. This file does not show that wiring.
- `src/modules/webhooks/tests/integration/sweep.test.ts` covers this file as an integration test.

## Notes
- **No double sends.** With a broker configured but down, the cron sweep deliberately leaves rows alone. A worker's `sendDueWebhookDeliveries` fallback sends them, and sending here too would double every delivery.
- **Duplicates are safe.** A row published twice is harmless. Whichever claim lands first makes the one real attempt, and every other delivery finds the row under a live lease.
- **Failed rows retry on their own.** A failed row is only logged. Its claim is lease-based, so it becomes due again and the next sweep picks it up.
- **No `jobs` rows.** Webhooks never write a `jobs` row, because the delivery row is the durable store.
- **Concurrency.** `INLINE_CONCURRENCY` matches the consumer's `prefetch` (set in the webhooks module's `module.ts`). It stops a dead endpoint's hard timeout from stacking up serially past the sweep's minute.
- **Batch ceiling.** The 200-row cap keeps a very late sweep from bursting an unbounded batch.
