---
source: src/modules/webhooks/tests/unit/catalog.test.ts
source_sha256: f15f6f7a42dfc420df253073f57a0316113a61e386b2fe7279bb89b2d7c1a335
context_sha256: 9774df6389c8234b5e9ee4e876eae56c3435d427e04601b5052556a51bdeef3a
generated_at: 2026-12-14T12:44:38.188552+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/unit/catalog.test.ts

## Purpose
Jest unit tests for the webhook event catalogue in `services/catalog`. They check that the catalogue lists only the events of registered modules, that the subscribe check rejects unlisted events, that each event is flagged by the caller's read rule, and that bad channel declarations fail at boot.

## Key elements
- **`listedNames()`**: returns the sorted event names the catalogue lists for an `admin` caller.
- **`flagsOf(role)`**: maps each listed event name to `actions.subscribe` for the given persona.
- **`registerWebhookCatalog` tests**:
  - Nothing is listed before any module is registered.
  - Only the events of the given modules are listed.
  - A registered module with no fragment (`webhooks`) is skipped.
  - Channel descriptions carry through. For `user.erased`, the entry is `{ name, description: 'An account was erased.', actions: { subscribe: true } }`.
- **`unknownEventTypes` tests**:
  - Listed names and `*` produce no unknowns.
  - Each unknown name is reported once, in request order.
  - An event from an unregistered module (`note.published`) is refused.
- **`read rules` tests**:
  - With `users` registered, `manager` gets `subscribe: false` on both events. `support` gets `true`, because it reads accounts through `UserDisplay`.
  - `unreadableEventTypes` expands `*` to every event.
  - A `customer` with no staff rule is not treated as a reader.
- **Bad `x-read-rule` tests**: a table-driven `it.each` over three cases: a missing rule, an undeclared rule (`nothing:Here`), and an own-rows rule (`read:Order`). Each must make `registerWebhookCatalog(['users'])` throw an error matching `/thing\.happened/`.

## Relationships
- Imports `listWebhookEventCatalog`, `registerWebhookCatalog`, `unknownEventTypes` and `unreadableEventTypes` from `../../services/catalog`, which is the code under test.
- Uses `callerAs(role)` from `tests/support/callers.ts` (`@tests/callers`) to build personas: `admin`, `manager`, `support` and `customer`.
- Uses `declaredWebhookEvents(modules)` from `tests/support/webhook-events.ts` (`@tests/webhook-events`) as the expected event names for the given modules.

## Notes
- Registration is module-level state. Every `describe` block resets it with `registerWebhookCatalog([])` in `afterEach`, so tests don't leak into each other.
- The boot-failure test mocks `fs.existsSync` to return true. It also mocks `fs.readFileSync` so that only paths ending in `asyncapi.webhooks.yaml` return a fake YAML fragment. Every other read goes to the real function, because Jest uses the same function for its transform and source-map cache. It calls `jest.restoreAllMocks()` in `afterEach`.
- The expected event names (`user.erased`, `user.updated`) and the role outcomes depend on the real `users` fragment and on the role definitions used by `callerAs`.
