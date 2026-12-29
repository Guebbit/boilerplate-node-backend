---
source: src/modules/webhooks/services/index.ts
source_sha256: a2a1fb87ccccfd8edd275affcef9760117afdfb76ef575193dd61ee1b53b1afe
context_sha256: 7788ca589e4d6ac7ed3273e41ba3f9a7ffd15d72cc74cdc7c3d3ee4d1e544f3a
generated_at: 2026-12-29T06:40:42.890017+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/index.ts

## Purpose
The services barrel for the webhooks module. It gathers the operations from the module's service files into a single `webhooksService` object, and controllers call through that object instead of importing the bare functions. It also re-exports a few public types.

## Key elements
- **`webhooksService`**: the exported object, which maps public names to implementations:
  - **Subscriptions** (`./subscriptions`): `listSubscriptions`, `createSubscription`, `getSubscription`, `updateSubscription`, `enableSubscription`, `disableSubscription`, `createSubscriptionSecret`, `removeSubscriptionSecret`, `removeSubscription`, `forgetOwner`.
  - **Deliveries** (`./deliveries`): `listDeliveries`, `getDelivery`, `replayDelivery`.
  - **Publish** (`./publish`): `subscribeToWebhookEvents`, the domain-event fan-out.
  - **Sweep** (`./sweep`): `sweepDueWebhookDeliveries` and `sendDueWebhookDeliveries`.
  - **Reencrypt** (`./reencrypt`): `reencryptWebhookSecrets`.
  - **Attempt** (`./attempt`): `processDeliveryJob`.
  - **Catalog** (`./catalog`): `listWebhookEventCatalog` and `registerWebhookCatalog`.
- **Type re-exports**:
  - `WebhookEventCatalogEntry`, from `@types`.
  - `SubscriptionWithMintedSecrets` and `SubscriptionListFilters`, from `./subscriptions`.
  - `DeliveryListFilters`, from `./deliveries`.

## Relationships
- The controllers listed as neighbors consume this barrel. They cover subscription CRUD, enable/disable, secret create/delete, deliveries list/get/replay, and the events catalog.
- `src/modules/webhooks/module.ts` and `src/modules/webhooks/index.ts` also sit in the graph next to this file. They are the module wiring and its public entry point.
- The service files split by what they do. `subscriptions.ts` and `deliveries.ts` are the admin surface's two resources. `attempt.ts` is the delivery core, shared by the replay in `deliveries.ts` and the queued worker. `sweep.ts` is the retry sweep that `sweep:webhook-retries` runs.

## Notes
- `readSecret` is deliberately not exported here. It checks neither the permission nor the code, and both of those are enforced on its route, so it must not be called through the barrel.
- The barrel exposes some names in the public service object that are not for the admin API, such as `processDeliveryJob`, `sweepDueWebhookDeliveries`, `reencryptWebhookSecrets` and `registerWebhookCatalog`. Other parts of the module call these.
