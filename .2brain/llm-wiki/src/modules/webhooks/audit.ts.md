---
source: src/modules/webhooks/audit.ts
generated_at: 2026-12-14T12:33:45.644420+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/audit.ts

## Purpose
Declares the audit actions the webhooks module emits and registers them into the app-wide audit action union via TypeScript module augmentation. Every write against a subscription (its `url` and secret ring) is audited, not only deletion, because those are the details a later data-protection question would target.

## Key elements
- `webhooksAuditActions`: a `const` object mapping action keys to dotted string values:
  - `admin.webhook_subscription.*`: `created`, `updated`, `enabled`, `disabled`, `secret_rotated`, `secret_removed`, `deleted`.
  - `admin.webhook_delivery.replayed`.
  - `system.webhook_subscription.auto_disabled` (`SYSTEM_WEBHOOK_SUBSCRIPTION_AUTO_DISABLED`).
- `declare module '@infrastructure/observability/audit'`: augments `AuditActionMap` with a `webhooks` entry. Its type is the union of the values of `webhooksAuditActions`.

## Relationships
- `src/modules/webhooks/services/attempt.ts`: the source of the `system.` auto-disable action. Its own consecutive-failure streak triggers it, not a request.
- `src/modules/webhooks/services/subscriptions.ts` and `src/modules/webhooks/services/deliveries.ts`: by the action names, these are the likely emitters of the subscription and replay actions. This file doesn't show the call sites.
- `src/modules/webhooks/tests/integration/delivery.test.ts` and `src/modules/webhooks/tests/integration/subscription-lifecycle.test.ts`: integration tests in the same module that sit near these actions in the graph. This file doesn't show what they assert.

## Notes
- The header comment points to `modules/account/audit.ts` for why actions are declared by augmentation. The augmented module, `@infrastructure/observability/audit`, owns `AuditActionMap`.
- The `system.` prefix marks actions with no caller. For the auto-disable action, the comment says `actorUserId: 'system'` is used so it isn't attributed to whichever worker ran the failing delivery.
- Actions use the `admin.` prefix for operator-initiated changes and `system.` for automatic ones.
- `as const` keeps the values as string literals. The augmentation needs this to build the union type.
