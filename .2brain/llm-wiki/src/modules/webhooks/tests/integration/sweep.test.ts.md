---
source: src/modules/webhooks/tests/integration/sweep.test.ts
source_sha256: 961493b696df49893a7af775f3882177e9be89c563ce383b0bad4cb15ae27f4c
context_sha256: 74e3189ebeb0f5fe6e15524ccad3380c477cbd117f207de8a4e96abc147b0a5f
generated_at: 2026-12-14T12:44:18.827581+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/integration/sweep.test.ts

## Purpose
Integration tests for the webhook retry sweep (`src/modules/webhooks/services/sweep.ts`) running against a real test database, with the queue publisher and the delivery step mocked. It covers what the sweep actually enqueues or sends. The file's header says `delivery.test.ts` never exercises this, because it calls `processDeliveryJob` directly on fixtures.

## Key elements
- `publishToQueueMock` / `isQueueEnabledMock`: mock `@infrastructure/adapters/queue`. They control whether a broker is configured and whether a publish is accepted.
- `deliverWebhookMock`: replaces `deliverWebhook` from `@modules/webhooks/transport/webhook-delivery` (the rest of that module stays real). The cases assert which rows it ran for.
- `createSubscription()`: saves a real subscription with one ring secret from `mintRingSecret()`.
- `createDue(subscription, eventId)`: saves a `pending` delivery whose `nextAttemptAt` is one second in the past.
- `overdueNow()`: reads the `webhook_deliveries_overdue` gauge from `metricsRegistry`. Each `get()` runs `collect`.
- Test groups:
  - **Default (broker up):**
    - A due `pending` row is published as `{ queue: WORKER_CHANNELS.WEBHOOK_DELIVER, payload: { deliveryId } }`. The row stays `pending`, so the sweep does not claim it.
    - An `in_flight` row with an expired lease is republished.
    - An `in_flight` row with a live lease is ignored.
    - A `pending` row not yet due is ignored.
  - **Overdue gauge (`WebhookRetriesStalled` alert):** a pending row 5 minutes late gives 0. Adding one 11 minutes late gives 1.
  - **No broker configured:**
    - `sweepDueWebhookDeliveries` sends due rows itself and records the outcome (`succeeded`).
    - It sends each of 7 due rows once.
    - It leaves rows under a live lease alone.
    - It resolves even if one send throws, and still attempts the other row.
  - **Broker configured but down (publish returns `false`):**
    - The cron `sweepDueWebhookDeliveries` leaves the due row `pending` and sends nothing.
    - `sendDueWebhookDeliveries` (the worker's fallback sweep) sends it without publishing, and the row becomes `succeeded`.

## Relationships
- Exercises `src/modules/webhooks/services/sweep.ts` (`sweepDueWebhookDeliveries`, `sendDueWebhookDeliveries`).
- Creates and reads data through `webhookSubscriptionRepository` and `webhookDeliveryRepository` in `src/modules/webhooks/repository.ts`, typed with `WebhookSubscriptionDocument` from `src/modules/webhooks/model.ts`.
- Uses `mintRingSecret` from `src/modules/webhooks/secrets.ts` to build subscription secrets.
- Imports `src/modules/webhooks/metrics.ts` for its side effect. That registers the overdue gauge with `metricsRegistry` from `src/infrastructure/observability/metrics-registry.ts`.
- Uses `WORKER_CHANNELS` from `src/types/index.ts` for the expected queue name.
- Uses `TEST_TENANT_ID` from `tests/support/callers.ts` and `setupTestDb()` from `tests/support/setup-test-db.ts` for the database lifecycle.

## Notes
- A broker that is configured but down is deliberately not handled by the cron sweep. The test comment says this avoids every delivery going out twice, since a worker sends it via `sendDueWebhookDeliveries`.
- The message carries only the delivery id (Claim Check pattern). The sweep never sets `in_flight`. The test refers to `sweep.ts`'s docblock for why a duplicate publish is safe.
- The mock for `deliverWebhook` is reset in the top-level `beforeEach`. The broker-down and no-broker groups set their own resolved values in nested `beforeEach` blocks.
