---
source: src/modules/webhooks/services/enqueue.ts
source_sha256: e54b0a087d643bbaa1dcb9117d88890f6d34323de43c58493bbf67f8fb006186
context_sha256: 3346596014c2b4d02875ab105b6775878f3c1a7ae88c0c436440da15acdb1f84
generated_at: 2026-12-14T12:40:40.812290+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/enqueue.ts

## Purpose
Single shared helper for publishing a webhook delivery attempt to the worker queue. Both the fast path (`publish.ts`, right after a delivery row is created) and the retry sweep (`sweep.ts`, for rows already due) use it. It follows the Claim Check pattern: the message carries only the delivery row's id, because the row in the database is the source of truth for everything an attempt needs.

## Key elements
- `enqueueDeliveryAttempt(delivery)`: builds a `WebhookDeliverJobPayload` of `{ deliveryId: String(delivery._id) }` and publishes it with `publishToQueue` to the `WORKER_CHANNELS.WEBHOOK_DELIVER` queue.
  - Returns `Promise<boolean>`. A truthy result means the broker took the message. `false` means nobody will consume it, either because there is no broker or because the broker refused it. The sweep treats `false` as its cue to send the row itself.

## Relationships
- `src/infrastructure/adapters/queue.ts`: provides `publishToQueue`, which does the actual publishing.
- `src/types/index.ts`: provides `WORKER_CHANNELS` (the queue name) and the `WebhookDeliverJobPayload` type.
- `src/modules/webhooks/model.ts`: provides the `WebhookDeliveryDocument` type of the input row.
- `src/modules/webhooks/services/publish.ts` and `src/modules/webhooks/services/sweep.ts`: the two callers.

## Notes
- This function never claims the row. Publishing an already-live row twice is safe, because the worker's own claim decides who performs the single HTTP attempt.
- Only the id is sent, so the consumer has to load the row to get what it needs.
