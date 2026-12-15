---
source: src/modules/webhooks/tests/integration/delivery-log.test.ts
source_sha256: f57b234637d7ffff113634e00c20b8857756c417c5c6de1731b06f2b1f7fc74a
context_sha256: 4cd2fd82982a44e3951a40c30e6ef3f4e33d7fafc99c7c5d7c89c91229879301
generated_at: 2026-12-14T12:42:30.273349+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/integration/delivery-log.test.ts

## Purpose
Integration tests, run against a real database, for the webhook delivery log's read path and the refusal cases of a replay. They check that the log is scoped to the caller's tenant and can be filtered by subscription and status. They also check that a replay with nothing to re-send answers 404 and leaves the delivery row untouched.

## Key elements
- `setupTestDb()`: called at module level to set up the test database.
- `context`: the shared service context, `{ caller: callerAs('manager'), analyticsConsent: false }`.
- `subscriptionIn(tenant)`: creates a stored subscription through `webhookSubscriptionRepository`. It uses `https://hooks.example.com/a`, event types `['*']` and a secret from `mintRingSecret().entry`.
- `deliveryFor(subscriptionId, tenant, status = 'pending', eventId?)`: creates a stored delivery through `webhookDeliveryRepository`. It uses a random `eventId` by default, event type `order.paid`, attempt 1 and `nextAttemptAt` set to now. The status is `'pending'` or `'succeeded'`.
- `describe('listing the delivery log')`:
  - Only the current tenant's deliveries are returned.
  - `list` narrows by `subscriptionId`, and by `subscriptionId` plus `status`.
- `describe('a replay with nothing to re-send')`: `replay` returns `success: false` with status 404 in three cases:
  - The delivery id does not exist.
  - The delivery belongs to another tenant.
  - The subscription was deleted. The error message is `'The subscription for this delivery no longer exists.'`, and the delivery's status stays `'succeeded'`.

## Relationships
- `src/modules/webhooks/services/deliveries.ts`: the code under test, through `list` and `replay`.
- `src/modules/webhooks/repository.ts`: `webhookSubscriptionRepository` and `webhookDeliveryRepository` seed data (`create`, `deleteOne`) and check the stored row afterwards (`findById`).
- `src/modules/webhooks/model.ts`: supplies the `WebhookSubscriptionDocument` type, used for the `_id` type of `subscriptionId`.
- `src/modules/webhooks/secrets.ts`: `mintRingSecret` supplies the secret on each test subscription.
- `tests/support/setup-test-db.ts`: `setupTestDb` provides the database lifecycle.
- `tests/support/callers.ts`: `callerAs` and `TEST_TENANT_ID` provide the manager caller and the default tenant.

## Notes
- The cross-tenant cases use the literal tenant `'another-tenant'`.
- The `list` ordering is not asserted, so multi-item results are compared after `toSorted()`.
- The result assertions use the `!result.success && ...` form to narrow the result type before reading `status` or `errors`.
