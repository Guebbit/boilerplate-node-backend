---
source: src/modules/webhooks/tests/contract/webhooks.contract.test.ts
source_sha256: 0547706a7798f4ab26f5127d1b658cb36247ebfc5c475efa5d89294ccad8f5e5
context_sha256: 2cd6c2002c1c39af73eb77f475e3fc79c3ba99b6352174b4ea43a584f4f2a3df
generated_at: 2026-12-14T12:42:09.439623+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/contract/webhooks.contract.test.ts

## Purpose
Contract tests for the `/webhooks` admin surface, checked against the bundled `openapi.yaml`. They cover subscription CRUD, the delivery log, replay, and the public event catalogue. The tests run through the HTTP API as an authenticated admin.

## Key elements
- `setupTestDb()`: called at module level to provision the test database.
- `subscriptionBody(overrides)`: builds a valid subscription payload (`https://example.test/inbox`, `eventTypes: ['user.updated']`). The URL is never actually called, because these tests deliver nothing.
- `describe` blocks seen in the visible portion:
  - `GET /webhooks/subscriptions`:
    - Lists the caller's own subscriptions with no `secret` or `newSecret`, and with a `secretIds` array.
    - Each row carries an `actions` map.
    - Sorts by `url`. The default is newest first.
    - Returns 422 for a sort field the contract doesn't list.
  - `GET /webhooks/subscriptions/:id`:
    - Returns the same shape as a list row.
    - Returns 404 for an unknown id, a malformed id, and another tenant's subscription.
  - `POST /webhooks/subscriptions`:
    - Returns 201 with a one-time `whsec_`-prefixed secret.
    - Returns 422 for plain `http://` URLs and for an empty `eventTypes`.
    - Returns 409 with code `WEBHOOK_SUBSCRIPTION_LIMIT_REACHED` at the cap. After a delete, creating works again.
  - `PUT /webhooks/subscriptions/:id`:
    - Replaces the subscription, and an omitted description is cleared.
    - Returns 422 if `enabled` is sent or a required field is missing.
    - Returns 404 for an id outside the admin's reach.
  - `PATCH /webhooks/subscriptions/:id`:
    - Leaves omitted fields unchanged.
    - Returns 422 for `enabled`.
    - Returns 404 for an unreachable id.
  - The rest of the file is not visible here.

## Relationships
- `tests/support/contract.ts` (`@tests/contract`): imported for its side effects. It presumably wires up the OpenAPI contract validation.
- `tests/support/setup-test-db.ts`: supplies `setupTestDb`.
- `tests/support/http.ts`: supplies `api()` (the request client) and `authenticateAsRole('admin')` (returns the `bearer` token).
- `tests/support/environment.ts`: supplies `setEnvironment`, used to set `NODE_WEBHOOK_SUBSCRIPTION_CAP`.
- `tests/support/webhook-events.ts`: supplies `declaredWebhookEvents`, which is imported. Its use is not visible in the shown portion, but it is presumably for the event catalogue tests.
- `src/modules/webhooks/repository.ts`: `webhookSubscriptionRepository` and `webhookDeliveryRepository` seed data directly. For example, a subscription for `another-tenant` is created to test tenant isolation.
- `src/infrastructure/adapters/ssrf-exemptions.ts`: `registerSsrfExemptOrigin` and `clearSsrfExemptOrigins` are imported. Their use is outside the visible portion.
- `tests/support/api.ts`: listed as a graph neighbor. It is not imported directly in the visible portion.

## Notes
- `resolve4` (`node:dns/promises`) and `Types` (mongoose) are imported. The visible portion doesn't show how they are used.
- Not-found and cross-tenant cases both return 404, and malformed ids get the same response as unknown ones.
- State changes to the subscription cap are made through `setEnvironment` inside the test itself.
