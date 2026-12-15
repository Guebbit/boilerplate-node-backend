---
source: src/modules/webhooks/authorization.yaml
source_sha256: ab2e0ffc542d760c23e71740b7cca1b429c9bbb7c18b6ed68015049a7db708c8
context_sha256: e5b9d38119c7e71ff918b00162df10cb01209edd6bb97a2298a0f9bfa597a355
generated_at: 2026-12-14T12:33:59.215248+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/authorization.yaml

## Purpose
Declares the permission rules and rule sets for the `webhooks` module. It defines which actions are allowed on the `WebhookSubscription` subject, and groups them into two sets, display and management, that can be granted together.

## Key elements
- **`rules`**: four tenant-scoped rules (`scope: tenant`, `module: webhooks`) on `WebhookSubscription`:
  - `read`: read the tenant's subscriptions, delivery log and event catalogue.
  - `create`: add a subscription and mint its first secret.
  - `update`: change a subscription, switch it on or off, rotate or drop a secret from its ring, and replay a delivery.
  - `delete`: remove a subscription.
- **`sets`**: named bundles of rules:
  - `WebhookDisplay` holds `read:WebhookSubscription`.
  - `WebhookManagement` holds `create:WebhookSubscription`, `update:WebhookSubscription` and `delete:WebhookSubscription`.

## Relationships
- Neighbors `authorization-roles.yaml` and `openapi.yaml` are not referenced in this file's content, so no interaction is visible here.
- Rules are identified as `action:Subject` (for example `read:WebhookSubscription`). The sets in this file use that form to reference the rules defined above them.

## Notes
- `update` covers several operations on purpose: editing, enabling or disabling, secret rotation or removal, and replaying a delivery. The description says they share one key because they have the same blast radius, either a party the tenant did not intend gets signed deliveries or the right one stops getting them.
- `delete` is a separate key from `update` because its blast radius is different.
- `WebhookManagement` does not include `read`. Per the sets as written, a role needs `WebhookDisplay` as well to see subscriptions.
