---
source: src/modules/webhooks/tests/unit/schema-contract.test.ts
source_sha256: cb64a331752d16ee4ca297e6b2239cd5294f1eed55bbc33a4bdfaff2ed5d2f1d
context_sha256: 68cf0c8b7b83cb227b9e657c47633cb347659e9def36e2c80e929a4b78751991
generated_at: 2026-12-14T12:45:09.003094+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/tests/unit/schema-contract.test.ts

## Purpose
Unit tests that pin the declared contracts of the two webhook Mongoose schemas (`webhookSubscriptionSchema`, `webhookDeliverySchema`) by inspecting the schema objects directly. This catches changes such as a dropped `required`, a flipped default, or a TTL index detached from the retention config. Integration tests that save only valid fixtures cannot catch those changes, because they don't alter what a valid document looks like.

## Key elements
- `DELIVERY_RETENTION_SECONDS`: `NODE_WEBHOOK_DELIVERY_RETENTION_DAYS` (default 30) converted to seconds. It is read from `currentEnvironment()`, so the TTL assertion follows the configured policy rather than a literal.
- `describe('webhookSubscriptionSchema')` asserts:
  - Required paths are exactly `consecutiveFailures`, `eventTypes`, `tenant` and `url`.
  - There is no `enabled` path, and `consecutiveFailures` defaults to `0`.
  - `secrets` defaults to `[]`, and its ring entries have `_id: false`.
  - Each ring entry requires `ciphertext` and `id`.
  - Two indexes exist: `disabledAt+eventTypes` and `tenant+createdAt(-1)`. Neither is unique or sparse.
  - `timestamps` is `true`.
- `describe('webhookDeliverySchema')` asserts:
  - Required paths are `attempt`, `eventId`, `eventType`, `payload`, `status`, `subscriptionId` and `tenant`.
  - These fields are not required: `responseCode`, `durationMs`, `error`, `nextAttemptAt`, `subjectId`, `leaseToken` and `leaseExpiresAt`.
  - `attempt` defaults to `1` and `status` defaults to `'pending'`.
  - The `status` enum is `pending`, `in_flight`, `succeeded` and `exhausted`.
  - The full list of seven indexes.
  - Only `createdAt_1` carries `expireAfterSeconds` (equal to `DELIVERY_RETENTION_SECONDS`).
  - `subscriptionId_1_eventId_1` is the only unique index.
  - `timestamps` is `true`.

## Relationships
- `@modules/webhooks/model` (`src/modules/webhooks/model.ts`): supplies the two schemas under test. The status enum comment says it mirrors `WebhookDeliveryStatus` there.
- `@tests/schema` (`tests/support/schema.ts`): supplies the introspection helpers `defaultOf`, `enumOf`, `indexOptionSpecs`, `indexSpecs`, `optionsOf`, `requiredPaths` and `subSchema`.
- `@infrastructure/config/store` (`src/infrastructure/config/store.ts`): `currentEnvironment()` provides the retention-days setting.

## Notes
- The retention fallback of 30 days is duplicated here and must match the default in `model.ts`.
- Index assertions use exact, ordered string lists. Adding, removing or reordering an index fails these tests, and the lists have to be updated by hand.
- Several comments tie the schema shape to other code: `secrets.ts` (`activeRingSecrets`), `src/modules/webhooks/services/subscriptions.ts` (the per-tenant cap) and `attemptDelivery`.
- The TTL index must be ascending on `createdAt`. A descending one would silently never delete anything.
