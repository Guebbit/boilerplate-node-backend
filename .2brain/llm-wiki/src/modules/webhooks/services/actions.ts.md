---
source: src/modules/webhooks/services/actions.ts
source_sha256: 6a7d1a1efd28f8d410fd7383c9c4f1dc54d655e33c1c07b46db9e9b16e8847b6
context_sha256: 554c44b807a416512f536ea6b117e76617d010694ef02ff602b63615ad9546cf
generated_at: 2026-12-29T06:40:35.928060+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/actions.ts

## Purpose
Central place that decides what a caller may do to a webhook subscription or delivery, so clients don't re-derive the rules. Each action flag requires the permission key that names the act (`update:WebhookSubscription`, `delete:WebhookSubscription`, `read:WebhookSecret`). A caller without the key gets `false`. The state half of each rule is read off the stored row, so listing subscriptions needs no extra loading.

## Key elements
- **`Standing`** (interface): the caller's permissions, with the booleans `update`, `delete` and `readSecret`, plus `reads(eventTypes)`. `reads` is true only if the caller may receive every event type in the filter.
- **`standingOn(caller)`**: builds a `Standing` from a `TenantCaller`. It uses `holds(...)` for the three keys and `unreadableEventTypes(...)` for `reads`.
- **`subscriptionActions`** (private): turns a `SubscriptionState` (`enabled`, `secretCount`, `eventTypes`) and a `Standing` into `WebhookSubscriptionActions`:
  - `update` and `delete` follow the caller's keys.
  - `enable` needs `update` and a disabled subscription. `disable` needs `update` and an enabled one.
  - `createSecret` needs `update` and `reads(eventTypes)`.
  - `deleteSecret` needs `update` and more than one secret.
  - `readSecret` needs the `readSecret` key and `reads(eventTypes)`.
- **`withSubscriptionActions(row, standing)`**: takes a `StoredWebhookSubscription` list row and adds `actions`, using `enabled`, `secretIds.length` and `eventTypes` from the row.
- **`viewSubscription(subscription, caller)`**: takes a full `WebhookSubscriptionDocument`. It derives state (`enabled = !disabledAt`, `secretCount` from `liveRingEntries(secrets)`), computes the actions, and returns `presentWebhookSubscription(...)`.
- **`deliveryActions(subscriptionEnabled, eventType, standing)`**: returns `{ replay }`. Replay needs `update`, a subscription that exists and is enabled, and `reads([eventType])`.

## Relationships
- `@kernel/ability` (`src/kernel/ability.ts`): provides `holds`, the permission check behind `standingOn`.
- `services/catalog.ts`: provides `unreadableEventTypes`, which implements the "can read every event" rule.
- `secrets.ts`: provides `liveRingEntries`, used to count the secrets that still sign on a document.
- `presenters.ts`: provides `presentWebhookSubscription`, which `viewSubscription` calls to shape the wire output.
- `repository.ts` and `model.ts`: supply the types `StoredWebhookSubscription` and `WebhookSubscriptionDocument`.
- `@types` (`src/types/index.ts`, `auth-context.ts`): supply `TenantCaller`, `WebhookSubscription`, `WebhookSubscriptionActions` and `WebhookDeliveryActions`.
- The subscription controllers (post, update, enable, disable, secret) and `services/subscriptions.ts` and `services/deliveries.ts` are neighbors in the graph. They are presumably the consumers of these helpers, but this file doesn't show how they call it.

## Notes
- Two paths compute the same flags from different sources. List rows use `withSubscriptionActions`, which counts `secretIds`. Documents use `viewSubscription`, which counts live ring entries and treats `disabledAt` as disabled.
- `createSecret` and `readSecret` check `reads(eventTypes)` against the stored filter, because a secret signs for that whole filter.
- `deleteSecret` is false for the last secret. A comment says the ring never empties, since `deleteSecret` returns 422 in that case.
- `deliveryActions` does not take a caller. Pass it a `Standing` from `standingOn`.
