---
source: tests/cross-cutting/webhook-event-producers-core.test.ts
generated_at: 2026-12-14T13:03:49.060615+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/webhook-event-producers-core.test.ts

## Purpose
A cross-cutting test that checks one rule in both directions for the core modules' webhook events. Every event that the registered `users` and `notes` modules declare in their `asyncapi.webhooks.yaml` must have a real producer. Nothing the `webhooks` subscriber fans out may name an event outside the declared catalogue. It runs through the real registry indirection and the domain-event bus, not mocks.

## Key elements
- `SOME_ID`: a syntactically valid Mongo id, used for payloads that only need the right shape.
- `REGISTERED_OWNERS`: `['notes', 'users']`, the modules whose fragments define the expected events.
- `declaredCatalog()`: returns `declaredWebhookEvents(REGISTERED_OWNERS)`, the expected event names.
- `createCatchAllSubscription()`: mints a ring secret and creates a `'*'` subscription on tenant `default`, so any producer's fan-out creates a delivery row.
- Test "every declared event is produced, and nothing else is":
  - It creates the catch-all subscription.
  - It emits `USER_ERASED`, `USER_PROFILE_CHANGED` and `NOTE_PUBLISHED` with synthetic payloads.
  - It reads back the `eventType` of every delivery row, and the sorted set of those types must equal the sorted declared catalogue.
- Test "GET /webhooks/events lists exactly what the registered modules declare": calls `webhooksService.listWebhookEventCatalog(callerAs('admin'))` and compares the sorted names with the declared catalogue.

## Relationships
- `src/kernel/registry.ts` (`registerModules`): `beforeEach` registers `noteModule`, `usersModule` and `webhooksModule`. The owner modules are needed because the `onRegistered` hook in `src/modules/webhooks/module.ts` resolves their `publicEvents` through the registry.
- `src/kernel/events.ts`: `emitDomainEvent` drives the producers, and `resetDomainEvents` in `afterEach` clears subscriptions between tests.
- `src/modules/users` and `src/modules/notes`: supply the event constants (`USER_ERASED`, `USER_PROFILE_CHANGED`, `NOTE_PUBLISHED`) and the module definitions.
- `src/modules/webhooks`:
  - `repository.ts` is used to create the subscription and to read deliveries.
  - `secrets.ts` supplies `mintRingSecret`.
  - `module.ts` is the subscriber under test.
  - `services/index.ts` supplies the catalogue listing.
- `tests/support`:
  - `setup-test-db.ts` supplies `setupTestDb()`, called at module level.
  - `webhook-events.ts` supplies `declaredWebhookEvents`.
  - `callers.ts` supplies `callerAs`.

## Notes
- The three emitted events are hardcoded. A newly declared event without a matching emit here makes the produced set smaller than the catalogue, so the first test fails.
- An emitted event that is not declared makes the produced set larger than the catalogue, so it fails the same way.
- The catalogue test compares against `declaredCatalog()` without sorting it, so it relies on `declaredWebhookEvents` already returning sorted names.
- Imports use the `@kernel`, `@modules` and `@tests` path aliases.
