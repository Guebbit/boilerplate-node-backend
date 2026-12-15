---
source: src/modules/users/analytics.ts
source_sha256: d3001f7586069c8b52b90a5e91000e61615b372dc144072d020bd064b49deb0b
context_sha256: b7fcc4a83b9a267ba8aea9b94b3baafb0ae620fdaa3760d840d8389697452ffe
generated_at: 2026-12-14T12:14:48.447431+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/analytics.ts

## Purpose
Declares the analytics event names the users module emits for the admin-facing side of account creation and lifecycle. It is distinct from the `account` module's self-signup `USER_SIGNED_UP`. Both are sent as the acting admin, never as the subject, because an event about another person belongs to the actor. It also registers these names into the analytics port's app-wide event-name union.

## Key elements
- `usersAnalyticsEvents`: a `const` object mapping intent keys to event-name strings:
  - `USER_CREATED` → `'user_created'`
  - `USER_DEACTIVATED` → `'user_deactivated'`. This is a product event as well as an administrative one. A churn dashboard counts it, and a plain "updated" signal would hide it.
- Module augmentation of `@infrastructure/observability/analytics`: adds a `users` key to `AnalyticsEventMap`. Its type is the union of the values of `usersAnalyticsEvents`.

## Relationships
- `src/modules/users/services/create.ts` and `src/modules/users/services/activation.ts` are neighbors in the graph, and the event names fit their create and deactivate flows. The file content doesn't show how they use these names.
- `src/modules/users/tests/integration/service.test.ts` is also a neighbor. The file content doesn't show what it asserts.
- The file depends on `@infrastructure/observability/analytics` only through type augmentation.

## Notes
- Adding an event means adding an entry to `usersAnalyticsEvents`. The augmented `AnalyticsEventMap` type derives from that object, so it needs no separate edit.
- The `as const` assertion keeps the values as string literals, which is what makes the union type precise.
- The file's header comment points to the analytics docs section on naming (`docs/understand/analytics.md#naming`) and notes that a sibling `./audit.ts` uses the same augmentation pattern for audit actions.
