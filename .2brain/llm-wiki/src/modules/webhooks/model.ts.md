---
source: src/modules/webhooks/model.ts
source_sha256: c0ff9611526ba2be53d1dcbeae54d47133af5f190939a12d9708881e96ae66ad
context_sha256: 03d55df4d8a3f2155b919ff8fe3f1298860738fa34aef18473214595f7de62f9
generated_at: 2026-12-29T06:39:20.820538+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/model.ts

## Purpose
Defines the two Mongoose collections the webhooks module owns. `webhooksubscriptions` holds a tenant's standing subscription to a slice of the public event catalogue. `webhookdeliveries` holds one row per event × subscription and tracks attempts through to success or exhaustion. This file contains the schemas, document types, indexes, serialization, and model entrypoints.

## Key elements
- `WebhookSecretRingEntry`: one entry in a subscription's secret ring (`id`, `ciphertext`, `createdAt`). Only the ciphertext is ever persisted.
- `WebhookSubscriptionDocument` / `WebhookSubscriptionModel`: the subscription document and model types. Fields include `tenant`, `url`, `eventTypes`, `consecutiveFailures`, `failingSince`, `disabledAt`, `autoDisabledAt`, `ownerUserId` and `secrets`.
- `webhookSubscriptionSchema`: the subscription schema.
  - `eventTypes` must be non-empty.
  - `tenant` is lowercased and trimmed.
  - `secrets` is an array of sub-documents with `_id: false` and an explicit string `id`.
  - It uses `timestamps` and `revisionPlugin`.
  - Indexes: `{tenant, createdAt:-1}` and `{disabledAt, eventTypes}`.
- `applyWebhookSubscriptionTransform`: the wire serialization, built with `applySerialization`.
  - It omits `tenant`, `ownerUserId` and `failingSince`.
  - In `after`, it replaces `secrets` with `secretIds` (live ring ids) and `retiringSecrets`.
  - It derives `enabled` from `disabledAt`.
- `webhookSubscriptionModel`: the model registered as `WebhookSubscription`.
- `WebhookDeliveryDocument` / `WebhookDeliveryModel`: the delivery document and model types. Fields include `eventId`, `eventType`, `subjectId`, `payload`, `attempt`, `status`, `responseCode`, `durationMs`, `error`, `nextAttemptAt`, `leaseToken` and `leaseExpiresAt`.
- `webhookDeliverySchema`: the delivery schema.
  - `status` is an enum of `WebhookDeliveryStatus` and defaults to `pending`.
  - `attempt` defaults to 1.
  - `subscriptionId` refs `WebhookSubscription`.
  - Indexes: a unique `{subscriptionId, eventId}`, plus `{tenant, createdAt:-1}`, `{subscriptionId, createdAt:-1}` and `{status, createdAt:-1}`.
  - The visible part of the file continues with the retry sweep's index.

## Relationships
- `@infrastructure/persistence/revision-plugin`: applied to the subscription schema to provide the edit counter behind `ETag`/`If-Match`.
- `@infrastructure/persistence/serialize`: supplies `applySerialization`, which builds the subscription wire transform.
- `./secrets`: `liveRingEntries` and `retiringRingSecrets` produce `secretIds` and `retiringSecrets` in the transform. `mintRingSecret` there creates the ring entry `id` before the subscription is saved.
- `./config`: `getWebhookDeliveryRetentionDays` is read once at import time for the delivery retention (TTL) setting.
- `@domain-primitives/time`: `DAY_SECONDS` is imported.
- `./repository`: comments say `disable`, `recordOutcome`, `enable`, `claimPending` and `claimForReplay` write the failure-streak and lease fields.
- `services/publish.ts`: the unique `{subscriptionId, eventId}` index makes fan-out idempotent for redelivered events. Its read uses the `{disabledAt, eventTypes}` index.
- `services/sweep.ts`: the sweep publishes due rows but never claims them.
- `index.ts`, `presenters.ts`, `services/*`: the other neighbors in the graph. Their specific use of these models is not shown in the visible content.

## Notes
- There is no stored `enabled` field. It is derived from `disabledAt`, so the two cannot disagree. `autoDisabledAt` is set together with `disabledAt` only by the failure guard, which is how an auto-disable differs from a manual pause.
- `failingSince` starts the current failure streak. It is absent when `consecutiveFailures` is 0.
- The wire transform reads and deletes `secrets` inside `after`, not via `omit`, because `omit` runs first. It lives in the transform because list reads use lean rows through `normalize` and never meet a presenter.
- `ownerUserId` is stored as an id pointer, not an email, for GDPR data minimisation. The wire transform omits it.
- Delivery `status` moves `pending` → `in_flight` → `succeeded`/`exhausted`. `in_flight` is a leased claim stamped with `leaseToken`/`leaseExpiresAt`, and callers never set it directly. A failed attempt with retries left returns to `pending` with a later `nextAttemptAt`. Only `exhausted` is terminal. An expired lease makes the row claimable again.
- The delivery retention TTL is evaluated at import time, because the TTL index is created once at startup.
