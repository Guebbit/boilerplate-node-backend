---
source: tests/cross-cutting/webhook-event-producers-core.test.ts
source_sha256: f51a667f14346a1c8b211856358cc40995b482c4cd5e329a488f7047b476f276
context_sha256: 1e5ddbc1a6d4e2aaddf5472e687a313bbc7e0e0e2540bd1cf700dd118216203d
generated_at: 2026-12-19T06:30:12.872359+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/webhook-event-producers-core.test.ts

## Purpose
A cross-cutting test enforcing both directions of one rule for the core modules' webhook events. Every event declared in the `users` and `notes` modules' `asyncapi.webhooks.yaml` fragments must have a real producer. The `webhooks` subscriber must not fan out any event the catalogue doesn't declare. The test checks that the set of produced event types equals the declared catalogue exactly.

## Key elements
- `setupTestDb()` — sets up the test database for the suite.
- `SOME_ID` — a syntactically valid Mongo id, used for payloads that only need the right shape.
- `REGISTERED_OWNERS` — `['notes', 'users']`, the owners whose declared events must fire.
- `declaredCatalog()` — returns the declared webhook event names for those owners via `declaredWebhookEvents`.
- `createCatchAllSubscription()` — mints a ring secret and creates a webhook subscription on tenant `default` with `eventTypes: ['*']`, so every producer's fan-out reaches it.
- Test 1, "every declared event is produced, and nothing else is":
  - It creates the catch-all subscription.
  - It emits `USER_ERASED`, `USER_PROFILE_CHANGED` and `NOTE_PUBLISHED` with synthetic payloads.
  - It reads back all delivery rows and collects their `eventType` values into a set.
  - It asserts that the sorted set equals the sorted declared catalogue.
- Test 2, "GET /webhooks/events lists exactly what the registered modules declare":
  - It calls `webhooksService.listWebhookEventCatalog` as an `admin` caller.
  - It compares the sorted event names with `declaredCatalog()`.

## Relationships
- `src/kernel/registry.ts` (`registerModules`) — registers `noteModule`, `usersModule` and `webhooksModule` in `beforeEach`. The owners are registered too, because their `publicEvents` are what the `onRegistered` hook in `src/modules/webhooks/module.ts` subscribes to.
- `src/kernel/events.ts` — `emitDomainEvent` triggers the producers. `resetDomainEvents` clears the bus in `afterEach`.
- `src/modules/users/index.ts`, `src/modules/users/module.ts`, `src/modules/notes/index.ts` and `src/modules/notes/module.ts` — supply the event constants `USER_ERASED`, `USER_PROFILE_CHANGED` and `NOTE_PUBLISHED`, and the module definitions.
- `src/modules/webhooks/module.ts` — `webhooksModule` is registered so its hook subscribes to the owners' public events.
- `src/modules/webhooks/repository.ts` — `webhookSubscriptionRepository` creates the subscription. `webhookDeliveryRepository` reads back the deliveries.
- `src/modules/webhooks/secrets.ts` — `mintRingSecret` supplies the secret entry for the subscription.
- `src/modules/webhooks/services/index.ts` — exports `webhooksService`, whose `listWebhookEventCatalog` backs the second test.
- `tests/support/setup-test-db.ts`, `tests/support/webhook-events.ts` and `tests/support/callers.ts` — provide `setupTestDb`, `declaredWebhookEvents` and `callerAs`.

## Notes
- The test goes through the real registry indirection rather than calling producers directly.
- The synthetic payloads only need the right shape. Note ids are `'e'`/`'u'` repeated 24 times.
- The first test's delivery query is capped at `limit: 100`.
- The catalogue is scoped to `notes` and `users` only. Events from other modules are not covered here.
