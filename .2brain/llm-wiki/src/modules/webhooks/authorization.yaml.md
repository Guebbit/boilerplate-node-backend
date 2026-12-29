---
source: src/modules/webhooks/authorization.yaml
source_sha256: cc959172a87406cbd7c332361d2e789694c19f424732f7b17f02f295ef303268
context_sha256: e5b9d38119c7e71ff918b00162df10cb01209edd6bb97a2298a0f9bfa597a355
generated_at: 2026-12-29T06:38:28.367016+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/authorization.yaml

## Purpose
Declares the permission rules and permission sets for the `webhooks` module. Each rule is an action on a subject (`WebhookSubscription` or `WebhookSecret`), scoped to a tenant. The sets bundle those rules into named groups.

## Key elements
- **`rules`** (all `module: webhooks`, `scope: tenant`):
  - `read:WebhookSubscription`: read the tenant's subscriptions, delivery log and event catalogue.
  - `create:WebhookSubscription`: add a subscription, which mints its first secret.
  - `update:WebhookSubscription`: change a subscription, switch it on or off, rotate or drop a secret from its ring, and replay a delivery. These share one key because they have the same blast radius.
  - `delete:WebhookSubscription`: remove a subscription. It is separate from update because its blast radius differs.
  - `read:WebhookSecret`: read one living signing secret again, in plaintext. It has `credential: false`, so only a signed-in person can hold it. API keys and personal tokens cannot.
- **`sets`**:
  - `WebhookDisplay` contains `read:WebhookSubscription`.
  - `WebhookManagement` contains `create`, `update` and `delete` on `WebhookSubscription`.
  - `WebhookSecretDisplay` contains `read:WebhookSecret`.

## Relationships
- `authorization-roles.yaml` is a sibling file in the same module. This file defines the rules and sets, and the sets are presumably what roles refer to. The content here does not show that mapping.
- `openapi.yaml` is the module's API description. This file does not reference it directly.

## Notes
- `read:WebhookSecret` deliberately has no `stepUp`. A comment explains that the route already asks for a fresh sign-in that included a code. A `stepUp` would send its own challenge, without the code, ahead of that, so one request would get two challenges.
- Rotating or dropping a secret and replaying a delivery are covered by `update`, not by separate rules.
- Reading the secret list is not in `WebhookDisplay`. `WebhookSecretDisplay` is a separate set.
