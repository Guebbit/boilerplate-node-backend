---
source: src/modules/webhooks/authorization.yaml
source_sha256: ab2e0ffc542d760c23e71740b7cca1b429c9bbb7c18b6ed68015049a7db708c8
context_sha256: fe4f9edd23d885f072b895d7ec758dae73dfa9ff1c8d59c150e6df57ff2231e2
generated_at: 2026-12-25T00:39:07.624589+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/authorization.yaml

## Purpose
Declares the authorization rules and rule sets for the `webhooks` module. It defines which actions can be performed on `WebhookSubscription` resources, and bundles them into two named sets for display and management.

## Key elements
- **`rules`**: four tenant-scoped rules on the `WebhookSubscription` subject, all with `module: webhooks`:
  - `read`: view the tenant's webhook subscriptions, delivery log and event catalogue.
  - `create`: add a subscription, minting its first secret.
  - `update`: change a subscription, enable or disable it, rotate or drop a secret from its ring, and replay a delivery. These share one key because they have the same blast radius: signed deliveries going to an unintended party, or the right party no longer receiving them.
  - `delete`: remove a subscription. It is separate from `update` because its blast radius differs.
- **`sets`**: named groupings of rules, referenced as `action:Subject`:
  - `WebhookDisplay`: `read:WebhookSubscription`.
  - `WebhookManagement`: `create:`, `update:` and `delete:WebhookSubscription`.

## Relationships
- The neighbor `authorization-roles.yaml` sits beside this file in the same module. This file defines the rules and sets, and the roles file is the likely place they are assigned. Nothing in this file references it directly.

## Notes
- All rules use `scope: tenant`.
- `WebhookManagement` does not include `read`. Read access comes from `WebhookDisplay`, so management users presumably need both sets.
- Replaying a delivery, rotating secrets and toggling a subscription are all covered by `update`. There are no separate permissions for them.
