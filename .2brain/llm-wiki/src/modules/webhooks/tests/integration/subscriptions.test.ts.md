---
source: src/modules/webhooks/tests/integration/subscriptions.test.ts
source_sha256: 3f9d7616c8ebfab954bb43b0df69e44328eb7cd9ba86c0d69c5def060c97cb01
context_sha256: 5cf9708fbde63589d0fe8b033ff8d2decec8891d96df02f7a32a7816489d1199
generated_at: 2026-12-19T06:27:03.068961+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/integration/subscriptions.test.ts

## Purpose
Integration tests (real test DB) for `create` in the webhook subscriptions service. They cover the subscription cap's race guard: `create` counts the tenant's subscriptions before inserting, then re-checks by insertion rank afterward. Two writers landing at the same instant can't be reproduced with a mocked repository, so this suite exists to exercise that second check. It also verifies that the creating caller's id is stored as the subscription owner.

## Key elements
- `setupTestDb()` — called at module level to set up the test database.
- `context` — a manager caller (`callerAs('manager')`) with `analyticsConsent: false`, shared by the cap test.
- `subscriptionBody(url)` — builds a `CreateWebhookSubscriptionRequest` with the given URL and `eventTypes: ['*']`.
- `describe('create — the subscription cap boundary')`
  - `beforeEach` sets `NODE_WEBHOOK_SUBSCRIPTION_CAP` to `'1'` via `setEnvironment`.
  - The test runs two `create` calls through `Promise.all`. It expects exactly one success and one failure.
  - The failure must have status `409` and an error with code `WEBHOOK_SUBSCRIPTION_LIMIT_REACHED`. The message is "This organisation has reached its webhook subscription limit."
  - It then searches the repository for the tenant and expects only one stored row, which shows the loser's row was rolled back.
- `describe('create — captures the owner id')`
  - One test creates a real user and calls `create` as that user's id. It checks that `toJSON()` omits `ownerUserId` and that the stored record's `ownerUserId` equals the user's id.
  - The other test uses the default stub caller id (`'test-user'`, not a real ObjectId). It checks that the id is stored as-is, since creation does no lookup.

## Relationships
- `src/modules/webhooks/services/subscriptions.ts` — the unit under test (`create`).
- `src/modules/webhooks/repository.ts` — `webhookSubscriptionRepository` (its `search` and `findById` methods) is used to inspect persisted rows.
- `tests/support/setup-test-db.ts` — provides `setupTestDb`.
- `tests/support/callers.ts` — provides `callerAs` and `TEST_TENANT_ID`.
- `tests/support/environment.ts` — provides `setEnvironment`, used to set the cap.
- `src/modules/users/tests/factories.ts` — provides `createUser`, used to get a real owner id.
- `src/types/index.ts` — provides the `CreateWebhookSubscriptionRequest` type.

## Notes
- The cap is set to 1 so the race has exactly one available slot. The pre-check alone would let both calls through, because both read a count of 0.
- Failure results are narrowed with `if (...) throw new Error('unreachable ...')` guards so TypeScript can access `status` and `errors`.
- `ownerUserId` is kept off the wire by `applyWebhookSubscriptionTransform` in `model.ts`. The test confirms this by checking `toJSON()`.
