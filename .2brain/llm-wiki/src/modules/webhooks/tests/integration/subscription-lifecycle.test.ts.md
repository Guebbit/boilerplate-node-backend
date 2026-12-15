---
source: src/modules/webhooks/tests/integration/subscription-lifecycle.test.ts
source_sha256: 97486462250d64b9af13f18fec90dc971ad93b164a7840d78ea8a0e721e52d00
context_sha256: 3cc42a8046a9d9c264e62956c862c5e485c89bea9a1393a7f4a6c80114e3953e
generated_at: 2026-12-14T12:43:49.818740+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/integration/subscription-lifecycle.test.ts

## Purpose
Integration tests for the webhook subscription service (`services/subscriptions`) run against a real test database. They cover listing, the content of refusal messages, what an update may and may not change, the secret ring's two operations (create and remove), and removal. The module doc says the HTTP-level contract suite is not part of the mutation ruler, so these tests pin the same outcomes at the service layer. The SSRF guard is replaced here because its own table lives in `tests/fuzz/`.

## Key elements
- **`jest.mock('@infrastructure/adapters/ssrf-guard')`**: keeps the real module but replaces `resolveSafeOutboundTarget`. The replacement records each URL in `mockChecked`. It rejects with `SsrfRefusedError('unsafe-address', …)` for the host `internal.example.test` (`REFUSED_HOST`). Any other host resolves to a fake public address (`203.0.113.9`).
- **`jest.mock('@infrastructure/observability/audit')`**: replaces the whole module with `auditPortMock()` from `@tests/ports`. The comment says `recordAudit` closes over its own module's `emitAuditEvent`, so a spy would not work. `mockEmitAuditEvent` exposes the emitter's calls.
- **`setupTestDb()`** plus `beforeEach`/`afterEach`: reset `mockChecked` and the audit mock, register the catalog with `['users']`, and silence `logger.warn` with a spy. After each test they reset the catalog to `[]` and restore the mocks.
- **Helpers**:
  - `context`: an admin caller with `analyticsConsent: false`.
  - `auditedAs(action)`: the audit events recorded under one action.
  - `outsideTheEnum(...names)`: casts strings to `WebhookEventFilter[]` so tests can pass names the contract's enum refuses and reach the service's own check.
  - `subscribe(url?, eventTypes?)`: creates a subscription through the service and throws if it is refused.
  - `stored(id)`, `ringIds(id)`, `read(id, key)`: read the stored row, its secret-ring entry ids, or one field, using `webhookSubscriptionRepository`.
- **Visible `describe` blocks** (the file continues beyond the excerpt):
  - `listing`: tenant isolation, newest-first order, the `enabled` filter, the `autoDisabled` filter (a manual pause versus the failure guard's disable), `sort` with `-url`, and per-row `actions`. A caller with read-only permission gets every action `false`.
  - `reading one`: `getById` returns `undefined` for an unknown id or another tenant's id.
  - `what a create refuses`:
    - Unknown event types give a 422 `VALIDATION_ERROR` that names the offending types and `details.field: 'eventTypes'`.
    - Catalogue types such as `user.erased` are accepted.
    - A URL the guard refuses gives a 422 with a generic message that does not leak the guard's reason. Nothing is stored, and `logger.warn` is called with `reason: 'unsafe-address'`.
    - A tenant at the limit gets a 409 `WEBHOOK_SUBSCRIPTION_LIMIT_REACHED` (the limit is set through `NODE_WEBHOOK_SUBSCRIPTION_CAP`).

## Relationships
- Calls the service functions `create`, `disable`, `enable`, `getById`, `list`, `remove`, `createSecret`, `removeSecret` and `update` from `services/subscriptions`.
- Calls `registerWebhookCatalog` from `services/catalog` to set which event types are valid.
- Reads and writes data directly through `webhookSubscriptionRepository` and `webhookDeliveryRepository` from `repository`. This includes seeding another tenant's row and calling `.disable()` to simulate the failure guard.
- Uses `mintRingSecret()` from `secrets` to build ring entries for seeded rows.
- Imports `webhooksAuditActions` from `audit` and the `WebhookSubscriptionDocument` type from `model`. It asserts on audit events through the mocked `@infrastructure/observability/audit` port.
- Spies on `logger` from `@infrastructure/adapters/logger`.
- Uses `setupTestDb`, `callerAs` and `setEnvironment` from `tests/support/*`. It imports the `WebhookEventFilter` type from `@types`.

## Notes
- The `mock*` prefix on `mockChecked` is required so the hoisted `jest.mock` factory may close over it.
- The "at its limit" test clears `mockChecked` after seeding and then expects no URL check on the refused create. The limit check therefore runs before the URL check.
- Tests build their own seed data, such as the foreign-tenant rows, directly through the repository rather than the service.
