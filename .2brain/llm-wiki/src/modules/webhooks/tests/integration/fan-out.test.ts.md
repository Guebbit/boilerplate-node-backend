---
source: src/modules/webhooks/tests/integration/fan-out.test.ts
source_sha256: 726f604f73d69d7cf401a0589dece2af03229c076e50bcdb5994d3100667e295
context_sha256: a5dc317c184a76238d5750994edd924a7272272c46d6f378464c1c7e6fdb9932
generated_at: 2026-12-14T12:43:16.297684+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/integration/fan-out.test.ts

## Purpose
Integration test for webhook fan-out. It checks that one public event produces delivery rows only for subscriptions that are enabled and whose event-type filter matches. It also checks that every row from one event shares the same `eventId` (`webhook-id`, which consumers dedupe on). Disabled subscribers are treated as cut off by the owner, so sending them data would be a leak.

## Key elements
- `subscribe(eventTypes, enabled)`: saves a real subscription through `webhookSubscriptionRepository.create`. It uses `TEST_TENANT_ID`, a placeholder `https://example.invalid/hook` URL, `consecutiveFailures: 0` and one secret from `mintRingSecret().entry`. When `enabled` is false it sets `disabledAt`.
- `announceSetup(meta?)`: registers a `user.setup_requested` handler through `subscribeToWebhookEvents`, mapping it to a public event with `data: { userId }`. It then calls `emitDomainEvent('user.setup_requested', { userId: 'user_1' }, meta)`. `meta` (`eventId`, `aggregateId`) stands in for what the outbox relay supplies. A plain emit has none.
- Test cases in `describe('webhook fan-out')`:
  - Only the enabled subscription with a matching filter gets a row. A disabled one and a non-matching `payment.succeeded` one do not.
  - A `['user.setup_requested']` subscription and a `['*']` subscription get two rows with one shared `eventId`.
  - The outbox `aggregateId` is stored as `subjectId` on every row.
  - A plain emit leaves `subjectId` off the row entirely (`not.toHaveProperty`).
  - When one subscription's delivery `create` rejects, the error is logged with that `subscriptionId` and `error`, and the healthy subscription still gets its row. `announceSetup()` resolves to `false` in this case.

## Relationships
- `@kernel/events` (`src/kernel/events.ts`): supplies `emitDomainEvent` to trigger fan-out and `resetDomainEvents`, which runs in `afterEach` to clear registered handlers.
- `@modules/webhooks/services/publish`: `subscribeToWebhookEvents` is the code under test.
- `@modules/webhooks/repository`: `webhookSubscriptionRepository` seeds data. `webhookDeliveryRepository` is used to read the resulting rows, and its `create` is spied on for the failure case.
- `@modules/webhooks/secrets`: `mintRingSecret` provides the secret for each subscription.
- `@infrastructure/adapters/logger`: the `logger` export is spied on to assert failure logging.
- `@tests/setup-test-db`: `setupTestDb()` sets up the test database.
- `@tests/callers`: provides `TEST_TENANT_ID`.
- `@infrastructure/adapters/queue` is mocked so `publishToQueue` resolves `true`.

## Notes
- The tests use a real database. Only the queue is mocked, and the `create` and `logger` spies exist only in the failure test.
- Delivery assertions compare `String(row.subscriptionId)` with `String(sub._id)`.
- `announceSetup` registers the handler on every call, so `resetDomainEvents` in `afterEach` is what keeps registrations from accumulating across tests.
- The failure test does not restore its spies. Whether the Jest config restores mocks between tests is not visible in this file.
