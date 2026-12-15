---
source: src/modules/webhooks/services/publish.ts
source_sha256: 3fee21bf0507634f608013a9962cfc05cf0da1f937783c14406b3ae079f00b1d
context_sha256: dc59fce76681e6d4301fe1a56b7757893449d835073429c0ef5f0c257d5140e9
generated_at: 2026-12-14T12:41:05.509692+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/publish.ts

## Purpose
The domain-event subscriber for the webhooks module. It listens to every domain event that a registered module's manifest maps to a `PublicEventTarget`. It projects each event into a public event and matches it against every enabled subscription's filter. For each match it writes one delivery row and enqueues one queue message. Publishing modules never import from `webhooks`, because the dependency runs the other way, through domain events.

## Key elements
- `subscribeToWebhookEvents(publicEvents)` is the only export. It registers one domain-event listener per `PublicEventTarget` in the map. The map comes from `resolvePublicEvents` and is keyed by domain event name. It runs once, from the `onRegistered` hook of the webhooks module's `module.ts`.
- `subscribeToTarget` (internal) calls `onDomainEvent` for one event name. It runs `target.toPublicEvent(payload)` and calls `fanOut` only if that returns a projection. `undefined` means the payload isn't a public event.
- `fanOut` (internal) loads enabled subscriptions and filters them with `matchesEventFilter(event.eventType, subscription.eventTypes)`. It then calls `deliverToOne` for each match using `Promise.allSettled`. It logs each failure, then throws one aggregate error if any failed.
- `deliverToOne` (internal) creates the delivery row. If a new row was created, it calls `enqueueDeliveryAttempt`.
- `createDeliveryRow` (internal) creates a `pending` row with `attempt: 1` and `nextAttemptAt: now`. It adds `subjectId` only when one is present. A duplicate-key error is turned into `null`.

## Relationships
- **`@kernel/events`**: provides `onDomainEvent`, `DomainEventMeta` (`eventId`, `aggregateId`) and `DomainEventName`.
- **`@kernel/registry`**: provides the `PublicEventTarget` and `PublicEventProjection` types. `resolvePublicEvents` builds the map this file consumes.
- **`../repository`**: supplies the subscription and delivery repositories used to find enabled subscriptions and create delivery rows.
- **`../domain`**: `matchesEventFilter` does the subscription filtering.
- **`../model`**: provides the `WebhookSubscriptionDocument` and `WebhookDeliveryDocument` types.
- **`./enqueue`**: `enqueueDeliveryAttempt` pushes the first attempt to the queue.
- **`@infrastructure/persistence/mongo-errors`**: `isDuplicateKey` detects the idempotency collision.
- **`@infrastructure/adapters/logger`**: logs per-subscription fan-out failures.
- **Tests**: `fan-out.test.ts` and `tests/integration/kernel/outbox.test.ts` cover the fan-out and outbox paths. Neither test file's content is visible here.

## Notes
- **Idempotency:** the outbox relay is at-least-once, so the same event can arrive twice. Uniqueness on `(subscriptionId, eventId)` makes the second arrival return `null`. That arrival creates no row and enqueues nothing.
- **Shared `eventId`:** one `eventId` is used across all matched subscriptions. It is the outbox row's id when the event came through the outbox, so a redelivered event keeps its id. Otherwise it is a fresh `randomUUID()`. Consumers dedupe on it as `webhook-id`, per Standard Webhooks. `aggregateId` is stored as each row's `subjectId`.
- **Failure handling:** `fanOut` attempts every matching subscription even if one fails. It then throws an aggregate error, so the event bus reports `false` and the outbox retries. Subscriptions that already have a row are skipped on the retry.
- **Queue publish:** the file describes it as fire-and-forget on purpose. If it fails, the row stays `pending` and a retry sweep (`sweep:webhook-retries`) picks it up, so the delivery is delayed at worst, not lost.
- **Casts in `subscribeToTarget`:** `domainEventName as DomainEventName` is needed because the name is a runtime string from manifests, not a literal. `toPublicEvent` is stored as `(payload: never) => …` because one lookup holds every module's target, so it is cast back to a callable. A name no module emits simply never fires.
