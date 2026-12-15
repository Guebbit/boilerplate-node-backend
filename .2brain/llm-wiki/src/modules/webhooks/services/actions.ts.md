---
source: src/modules/webhooks/services/actions.ts
source_sha256: 08b8a45d0df2078bb04342a10d4fa12c117ee1e581bbd32627d466097536424f
context_sha256: 554c44b807a416512f536ea6b117e76617d010694ef02ff602b63615ad9546cf
generated_at: 2026-12-14T12:39:34.859763+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/actions.ts

## Purpose
Centralizes the rules for what a caller may do to a webhook subscription or delivery, so clients don't re-derive them. Each flag requires the caller to hold the matching ability key (for example `update:WebhookSubscription`), and otherwise the flag is `false`. The state half of each rule comes from the stored subscription row, so listing subscriptions adds the `actions` block without loading anything more.

## Key elements
- **`Standing`**: Interface describing how a caller stands to subscriptions. It has `update` and `delete` booleans, plus `reads(eventTypes)`, which says whether the caller may receive every event type in a filter.
- **`standingOn(caller)`**: Builds a `Standing` from a `TenantCaller`. It uses `holds` for `update` and `delete` on `WebhookSubscription`. `reads` is true when `unreadableEventTypes(...)` returns nothing.
- **`subscriptionActions`** (internal): Maps a `SubscriptionState` (`enabled`, `secretCount`, `eventTypes`) and a `Standing` to `WebhookSubscriptionActions`:
  - `update` and `delete` follow the caller's standing.
  - `enable` needs `update` and the subscription disabled.
  - `disable` needs `update` and the subscription enabled.
  - `createSecret` needs `update` and the caller able to read every event type in the stored filter.
  - `deleteSecret` needs `update` and more than one secret.
- **`withSubscriptionActions(row, standing)`**: Takes a lean `StoredWebhookSubscription` list row and returns a `WebhookSubscription` with `actions` added. It reads `enabled`, `secretIds.length` and `eventTypes` straight off the row.
- **`viewSubscription(subscription, caller)`**: Takes a full `WebhookSubscriptionDocument` and presents it with `presentWebhookSubscription`, adding actions for the caller. Here `enabled` is `!disabledAt` and the secret count is `liveRingEntries(subscription.secrets).length`.
- **`deliveryActions(subscriptionEnabled, eventType, standing)`**: Returns `WebhookDeliveryActions`. `replay` needs `update`, an existing and enabled subscription, and read access to the delivery's event type.

## Relationships
- **`src/kernel/ability.ts`**: Supplies `holds`, which checks the caller's ability keys.
- **`src/modules/webhooks/services/catalog.ts`**: Supplies `unreadableEventTypes`, which backs the `reads` check in `standingOn`.
- **`src/modules/webhooks/secrets.ts`**: Supplies `liveRingEntries`, which counts the secrets that still sign on a document.
- **`src/modules/webhooks/presenters.ts`**: Supplies `presentWebhookSubscription`, which `viewSubscription` calls.
- **`src/modules/webhooks/repository.ts`** and **`src/modules/webhooks/model.ts`**: Supply the `StoredWebhookSubscription` and `WebhookSubscriptionDocument` types.
- **`src/types/index.ts`** and **`src/types/auth-context.ts`**: Supply `TenantCaller`, `WebhookSubscription`, `WebhookSubscriptionActions` and `WebhookDeliveryActions`.
- The controllers `post-subscription.ts`, `post-subscription-enable.ts`, `post-subscription-disable.ts`, `post-subscription-secret.ts` and `update-subscription.ts` (all under `src/modules/webhooks/controllers/`), along with `src/modules/webhooks/services/subscriptions.ts` and `src/modules/webhooks/services/deliveries.ts`, sit next to this file in the graph. They are the surrounding subscription and delivery flows that use these helpers. The file itself doesn't show how each one calls it.

## Notes
- The list path (`withSubscriptionActions`) and the single-document path (`viewSubscription`) derive the same state from different shapes. Keep them consistent when changing a rule.
- `deleteSecret` follows the rule that a secret ring never empties. A comment says `deleteSecret` returns a 422 in that case, so at least two secrets must exist before one can be dropped.
- `createSecret` requires read access to the whole stored filter, because a newly minted secret signs for that filter.
- `deliveryActions` takes `eventType` and `subscriptionEnabled` as plain arguments, so callers must resolve the subscription's existence and enabled state first.
