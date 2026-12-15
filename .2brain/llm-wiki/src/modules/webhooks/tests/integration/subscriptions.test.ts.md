---
source: src/modules/webhooks/tests/integration/subscriptions.test.ts
generated_at: 2026-12-14T12:44:02.563600+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/integration/subscriptions.test.ts

## Purpose
Integration tests for `create` in `src/modules/webhooks/services/subscriptions.ts`, run against a real test database. The first suite covers the subscription cap's race guard. `create` checks the tenant's count before inserting, then re-checks by insertion rank afterwards. A mocked repository can't reproduce two writers landing at the same instant, so this suite exercises that second check for real. The second suite checks how the creating caller's id is stored as the owner.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- `context`: a manager caller (`callerAs('manager')`) with `analyticsConsent: false`.
- `subscriptionBody(url)`: builds a valid `CreateWebhookSubscriptionRequest` with `eventTypes: ['*']`.
- `describe('create — the subscription cap boundary')`:
  - Sets `NODE_WEBHOOK_SUBSCRIPTION_CAP` to `'1'` before each test.
  - Fires two `create` calls with `Promise.all`.
  - Expects exactly one success. The other must fail with status 409 and error code `WEBHOOK_SUBSCRIPTION_LIMIT_REACHED` (message: "This organisation has reached its webhook subscription limit.").
  - Then searches the repository for the tenant and expects only one stored row. This confirms the loser's row was rolled back and deleted.
- `describe('create — captures the owner id')`:
  - With a real user from `createUser`, the stored `ownerUserId` equals that user's id. The serialized `subscription.toJSON()` omits `ownerUserId`.
  - With the default stub caller, `ownerUserId` is stored as `'test-user'`, which is not a real ObjectId. Creation performs no lookup or resolution of the id.

## Relationships
- `src/modules/webhooks/services/subscriptions.ts`: the unit under test, via its `create` export.
- `src/modules/webhooks/repository.ts`: `webhookSubscriptionRepository` (`search` and `findById`) is used to inspect persisted rows.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`.
- `tests/support/callers.ts`: provides `callerAs` and `TEST_TENANT_ID`.
- `tests/support/environment.ts`: provides `setEnvironment`, used to set the cap.
- `src/modules/users/tests/factories.ts`: provides `createUser`.
- `src/types/index.ts`: provides the `CreateWebhookSubscriptionRequest` type, imported via `@types`.

## Notes
- The race test depends on real concurrency against the database. Mocking the repository would defeat its purpose.
- The `ownerUserId` omission from the wire format is attributed in a comment to `applyWebhookSubscriptionTransform` in `model.ts`, referenced as `../../model.ts`.
- Only the cap test sets the cap env var, in `beforeEach`. The owner-id tests do not set it.
