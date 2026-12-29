---
source: src/modules/webhooks/audit.ts
source_sha256: 5b444c3d398784bbc32f231e84f9584a728408ee3d8cb2af9c3cde9f480c7bd6
context_sha256: a4e1b742ee3efb608a53cb74beb725e43736dc477977b7ab8e0c054f862b2bfa
generated_at: 2026-12-29T06:38:18.302518+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/audit.ts

## Purpose
Declares the audit actions the webhooks module emits and registers them into the app-wide audit action type by module augmentation. Every write to a webhook subscription is audited, not only deletion. The one read that returns a secret is audited too. The reason given is that a subscription's `url` and secret ring are likely subjects of later data-protection questions.

## Key elements
- `webhooksAuditActions`: a `const` object mapping action keys to dotted action strings.
  - Subscription actions, all prefixed `admin.webhook_subscription.`: `created`, `updated`, `enabled`, `disabled`, `secret_rotated`, `secret_removed`, `secret_read`, `deleted`.
  - Delivery action: `admin.webhook_delivery.replayed`.
  - System action: `system.webhook_subscription.auto_disabled`, under `SYSTEM_WEBHOOK_SUBSCRIPTION_AUTO_DISABLED`.
- `declare module '@infrastructure/observability/audit'`: augments `AuditActionMap` with a `webhooks` entry. Its type is the union of all values in `webhooksAuditActions`.

## Relationships
- `services/attempt.ts`: the file's comment names it as the origin of the `system.` auto-disable action. Its consecutive-failure streak triggers that action, not a request.
- `services/subscriptions.ts` and `services/deliveries.ts`: these are graph neighbors, and the `admin.*` subscription and delivery-replay actions fit their operations. This file doesn't reference them directly.
- `tests/integration/delivery.test.ts` and `tests/integration/subscription-lifecycle.test.ts`: integration tests that are graph neighbors of this file. The file doesn't say what they assert.
- `@infrastructure/observability/audit`: provides `AuditActionMap`, which this file extends.
- `modules/account/audit.ts`: the comment points there for the reasoning behind declaring actions by augmentation.

## Notes
- The `system.` action is meant to be recorded with `actorUserId: 'system'`. The comment gives the reason: the decision came from the failure streak, not a caller, so it shouldn't be attributed to whichever worker process ran the failing delivery.
- Action strings follow the pattern `admin.<resource>.<verb>` for caller-driven actions and `system.<resource>.<verb>` for automatic ones.
- The file only declares names and types. It holds no runtime logic beyond the constant object.
