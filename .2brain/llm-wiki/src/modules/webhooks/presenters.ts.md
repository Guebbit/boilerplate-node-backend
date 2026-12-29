---
source: src/modules/webhooks/presenters.ts
source_sha256: 1769c03e5935f6de0aad81a15a5fd7c608c73cb5a912d38d5f8a9bb402ac8b34
context_sha256: bf8506b088ac522577002ed2ec745e38c1d99c67b1e10135295b63487b16807b
generated_at: 2026-12-29T06:39:48.878106+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/presenters.ts

## Purpose
Converts stored webhook documents into their wire shapes. Webhooks serve two resources, a subscription and its delivery log, so the file has one presenter for each. The `create` and `secrets` controllers add a plaintext secret on top of the subscription presenter. All other subscription reads and the delivery reads return these shapes unchanged.

## Key elements
- `presentWebhookSubscription(document, actions)` takes a `WebhookSubscriptionDocument` and the caller's finished `WebhookSubscriptionActions`. It returns a `WebhookSubscription`.
  - It spreads `document.toJSON()`, cast to `StoredWebhookSubscription`, and adds `actions`.
  - The result is wrapped in `carryVersion(document, ...)`, which carries the document's version onto the output.
  - Per the comments, the model's `toJSON` transform maps `_id` to `id`, collapses the ring to `secretIds`, and adds the derived `enabled`.
- `presentWebhookDelivery(document, actions, readsEvent)` takes a `WebhookDeliveryDocument`, `WebhookDeliveryActions` and a boolean. It returns a `WebhookDelivery`.
  - It spreads `document.toJSON()`, cast to `Omit<WebhookDelivery, 'actions'>`, and adds `actions`.
  - It includes `subjectId` from the document only when `readsEvent` is true and the document has a `subjectId`.

## Relationships
- `./model` supplies the `WebhookSubscriptionDocument` and `WebhookDeliveryDocument` types. Their schema `toJSON` transforms do the real reshaping.
- `./repository` supplies the `StoredWebhookSubscription` type used to cast the subscription's `toJSON()` output.
- `@types` (`src/types/index.ts`) supplies the wire types `WebhookSubscription`, `WebhookDelivery` and their `...Actions` types.
- `@infrastructure/persistence/versioning` supplies `carryVersion`, which is used only for subscriptions.
- `services/actions.ts` produces the finished `actions` that callers pass in. Delivery callers presumably pass the delivery actions in the same way, but only the subscription actions' origin is stated in the file.
- `services/deliveries.ts` is a graph neighbor. This file doesn't show how it uses the presenters.

## Notes
- The presenters do not compute `actions` or decide `readsEvent`. Callers do both.
- `toJSON()` is cast because Mongoose types it as a generic object. The comments say it leaves no date or id objects (see `serialize.ts`) and that contract tests check the rest.
- Only the delivery presenter gates a field. `subjectId` is omitted unless the caller may read the delivery's event.
