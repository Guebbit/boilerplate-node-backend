---
source: src/modules/webhooks/presenters.ts
source_sha256: c889f590c7c47af3dacad0d862b40c6d72a7331c9e0a59e56d17c066ff7ec628
context_sha256: bf8506b088ac522577002ed2ec745e38c1d99c67b1e10135295b63487b16807b
generated_at: 2026-12-14T12:38:10.829545+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/presenters.ts

## Purpose
Converts stored webhook documents into their wire shapes. Webhooks has two resources, a subscription and its delivery log, so the file has one presenter for each. The `create` and `secrets` controllers add a one-time plaintext secret on top of the subscription presenter. All other subscription reads and the delivery reads return these outputs unchanged.

## Key elements
- `presentWebhookSubscription(document, actions)` takes a `WebhookSubscriptionDocument` and the caller's finished `WebhookSubscriptionActions`. It returns a `WebhookSubscription`.
  - It spreads `document.toJSON()`, cast to `StoredWebhookSubscription`, and adds `actions`.
  - It wraps the result in `carryVersion(document, …)`.
- `presentWebhookDelivery(document, actions, readsEvent)` takes a `WebhookDeliveryDocument`, the caller's `WebhookDeliveryActions`, and a `readsEvent` flag. It returns a `WebhookDelivery`.
  - It spreads `document.toJSON()`, cast to `Omit<WebhookDelivery, 'actions'>`, and adds `actions`.
  - It adds `subjectId` only when `readsEvent` is true and the document has a `subjectId`.

## Relationships
- `src/modules/webhooks/model.ts` provides the `WebhookSubscriptionDocument` and `WebhookDeliveryDocument` types. Its schema `toJSON` transform does the shape conversion:
  - `_id` becomes `id`.
  - The secret ring collapses to `secretIds`.
  - `enabled` is derived.
- `src/modules/webhooks/repository.ts` provides the `StoredWebhookSubscription` type, which describes what `toJSON` produces.
- `src/modules/webhooks/services/actions.ts` computes the `actions` that callers pass in. Those arrive finished, and the presenters don't compute them.
- `src/modules/webhooks/services/deliveries.ts` is listed as a neighbor. The file's code doesn't reference it directly.
- `src/infrastructure/persistence/versioning.ts` provides `carryVersion`, which the subscription presenter uses. The delivery presenter doesn't use it.
- `src/types/index.ts` (imported as `@types`) defines the `WebhookSubscription`, `WebhookSubscriptionActions`, `WebhookDelivery` and `WebhookDeliveryActions` types.

## Notes
- `toJSON()` is typed loosely, so both presenters rely on casts to assert the wire shape. The code comments say the contract tests check that no date or id objects remain (see `serialize.ts`).
- `subjectId` is gated on `readsEvent`. Without that permission it is left out of the delivery output.
