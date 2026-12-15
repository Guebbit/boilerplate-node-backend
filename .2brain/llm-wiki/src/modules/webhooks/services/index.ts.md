---
source: src/modules/webhooks/services/index.ts
source_sha256: 4934e62853281e8f13b593a39f53a64a84ee27a224489bf83ba06d7c0aa4164c
context_sha256: 7788ca589e4d6ac7ed3273e41ba3f9a7ffd15d72cc74cdc7c3d3ee4d1e544f3a
generated_at: 2026-12-14T12:40:47.826805+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/index.ts

## Purpose
Barrel for the webhooks module's services. It collects the operations from the split service files into a single `webhooksService` object. Controllers call through this object and never import the bare functions. The file's header describes the split:
- `subscriptions.ts` and `deliveries.ts` are the admin surface's two resources.
- `attempt.ts` is the delivery core. Both the replay in `deliveries.ts` and the queued worker share it.
- `sweep.ts` is the retry sweep that `sweep:webhook-retries` runs.
- `publish.ts` is the domain-event fan-out.

## Key elements
- **`webhooksService`** is the exported object. Its members are grouped below.
  - Subscriptions, from `subscriptions.ts`:
    - `listSubscriptions` (`list`)
    - `createSubscription` (`create`)
    - `getSubscription` (`getById`)
    - `updateSubscription` (`update`)
    - `enableSubscription` (`enable`)
    - `disableSubscription` (`disable`)
    - `createSubscriptionSecret` (`createSecret`)
    - `removeSubscriptionSecret` (`removeSecret`)
    - `removeSubscription` (`remove`)
    - `forgetOwner`
  - Deliveries, from `deliveries.ts`:
    - `listDeliveries` (`list`)
    - `getDelivery` (`get`)
    - `replayDelivery` (`replay`)
  - Other members:
    - `subscribeToWebhookEvents` (from `publish`)
    - `sweepDueWebhookDeliveries` and `sendDueWebhookDeliveries` (from `sweep`)
    - `reencryptWebhookSecrets` (from `reencrypt`)
    - `processDeliveryJob` (from `attempt`)
    - `listWebhookEventCatalog` and `registerWebhookCatalog` (from `catalog`)
- **Type re-exports:**
  - `WebhookEventCatalogEntry`, from `@types`.
  - `SubscriptionWithMintedSecrets` and `SubscriptionListFilters`, from `./subscriptions`.
  - `DeliveryListFilters`, from `./deliveries`.

## Relationships
- The listed controllers sit on the consuming side of this barrel. They cover subscription CRUD, enable/disable, secret create/delete, delivery list/get, delivery replay, and the events catalog. They call the matching `webhooksService` methods.
- `src/modules/webhooks/module.ts` and `src/modules/webhooks/index.ts` are also related through the dependency graph. They are the module wiring and the public entry point.

## Notes
- Several members are renamed on the way in. For example, `subscriptions.getById` becomes `getSubscription`, and `deliveries.get` becomes `getDelivery`. Look up service functions by their `webhooksService` name, not their name in the source file.
- Add new service operations to this object so controllers keep a single entry point.
