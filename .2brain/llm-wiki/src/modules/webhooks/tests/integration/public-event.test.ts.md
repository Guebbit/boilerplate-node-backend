---
source: src/modules/webhooks/tests/integration/public-event.test.ts
source_sha256: 0c71889c5dad49ae790b53e35d8f875b773d043f2767a4ef86eb9847720d20af
context_sha256: abdee05112629e6a69e20fcdbb85baf063bc06b1c3f356a3572a7207d242c4e1
generated_at: 2026-12-14T12:43:23.614357+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/integration/public-event.test.ts

## Purpose
Integration tests for the "public event" behavior of webhooks: an event marked `x-read-rule: public` can be subscribed to by a caller who has no account-read rule. The `note` module declares the only such event (`note.published`), so these cases live here (file is tagged `// requires-module: notes`). The read-rule cases in `event-read-rule.test.ts` and `catalog.test.ts` use only the account events.

## Key elements
- **Setup**: `setupTestDb()` provisions the test DB. `beforeAll` calls `registerWebhookCatalog(['users', 'notes'])`, and `afterAll` resets it with `registerWebhookCatalog([])`.
- **`asManager` / `asAdmin`**: Context objects (`caller: callerAs(...)`, `analyticsConsent: false`). The manager can write subscriptions but cannot read accounts.
- **Catalog flag test**: `listWebhookEventCatalog` for a manager shows `note.published` with `actions.subscribe: true` and `user.updated` with `false`.
- **Subscribe test**: A manager's `create` for `note.published` succeeds with status 201.
- **Subject visibility test**: A delivery row is inserted directly through `webhookDeliveryRepository.create`. The test then checks that `listDeliveries` for the manager returns its `subjectId` (`note-3`).
- **Escalation test**: An admin creates a `*` subscription. A manager then calls `update` to narrow it to `note.published` and change the URL to an attacker's. The call fails with `WEBHOOK_EVENT_READ_REQUIRED`. The test then reads the row back through `webhookSubscriptionRepository.findById` and checks that `eventTypes` is still `['*']`.

## Relationships
- `services/subscriptions`: provides `create` and `update`, the operations under test.
- `services/deliveries`: provides `list` (imported as `listDeliveries`), which shows the delivery's subject to the manager.
- `services/catalog`: provides `registerWebhookCatalog` and `listWebhookEventCatalog`, which determine the event set and the per-caller `subscribe` flags.
- `repository`: `webhookDeliveryRepository` seeds delivery rows. `webhookSubscriptionRepository` checks that the stored subscription was not changed.
- `tests/support/setup-test-db` and `tests/support/callers`: supply the DB fixture (`setupTestDb`) and role-based callers (`callerAs`).

## Notes
- The tests don't reset catalog registration between cases. It is registered once for the whole file and cleared afterward.
- The create calls in the tests that need a subscription throw `setup failed` if creation is refused, so a failure in setup is distinguishable from a failed assertion.
- The last test covers a guard against combining an event-type narrowing and a URL redirect in one `update` call by a caller who lacks the read rule for the existing `*` stream.
