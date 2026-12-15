---
source: src/modules/webhooks/model.ts
source_sha256: 55921168000535805bc2b4bd59cf18cfa88143ffd671c5884fe07d6f82081162
context_sha256: 03d55df4d8a3f2155b919ff8fe3f1298860738fa34aef18473214595f7de62f9
generated_at: 2026-12-14T12:37:23.146616+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/model.ts

## Purpose
Defines the two Mongoose collections the webhooks module owns. `webhooksubscriptions` holds a tenant's standing subscription to a slice of the public event catalogue. `webhookdeliveries` holds one row per event × subscription and tracks attempts through to success or exhaustion. It also sets up the indexes and the wire serialization for subscriptions.

## Key elements
- **`WebhookSecretRingEntry`**: a ring entry with `id`, `ciphertext` and `createdAt`. Only the ciphertext is ever persisted.
- **`WebhookSubscriptionDocument` / `WebhookSubscriptionModel`**: the subscription document and model types.
  - Fields: `tenant`, `url`, `description`, `eventTypes`, `consecutiveFailures`, `disabledAt`, `autoDisabledAt`, `failingSince`, `ownerUserId`, `secrets`.
  - There is no stored `enabled` flag. It is derived from `disabledAt`.
- **`webhookSubscriptionSchema`**:
  - `tenant` is lowercased and trimmed.
  - `eventTypes` must contain at least one entry.
  - `secrets` is an embedded sub-schema with `_id: false`, an explicit string `id`, and `createdAt` timestamps only.
  - It uses `revisionPlugin` for ETag / `If-Match` support.
  - Indexes: `{tenant, createdAt:-1}` and `{disabledAt, eventTypes}`. The second serves `publish`'s fan-out read.
- **`applyWebhookSubscriptionTransform`**: applies `applySerialization` with these effects:
  - It omits `tenant`, `ownerUserId` and `failingSince`.
  - In `after`, it replaces `secrets` with `secretIds` (live ring ids) and `retiringSecrets`. It also adds `enabled = !disabledAt`.
- **`webhookSubscriptionModel`**: the model, registered as `WebhookSubscription`.
- **`WebhookDeliveryDocument` / `WebhookDeliveryModel`**: the delivery document and model types.
  - Fields: `tenant`, `subscriptionId`, `eventId`, `eventType`, `subjectId`, `payload`, `attempt`, `status`, `responseCode`, `durationMs`, `error`, `nextAttemptAt`, `leaseToken`, `leaseExpiresAt`.
  - Status flow is `pending` → `in_flight` → `succeeded` or `exhausted`. Only `exhausted` is terminal. A failed attempt with retries left returns to `pending` with a later `nextAttemptAt`.
- **`webhookDeliverySchema`**:
  - `status` is an enum of `WebhookDeliveryStatus` and defaults to `pending`.
  - `attempt` defaults to 1.
  - `payload` is `Mixed`.
  - `subscriptionId` refs `WebhookSubscription`.
  - Indexes visible: unique `{subscriptionId, eventId}`, `{tenant, createdAt:-1}`, `{subscriptionId, createdAt:-1}` and `{status, createdAt:-1}`. A further index for the retry sweep begins at the end of the visible content.
- **`deliveryRetentionDays`**: read from `getWebhookDeliveryRetentionDays()` at import time, because the TTL index is created once at startup.

## Relationships
- **`./config`**: supplies the delivery retention days.
- **`./secrets`**: `liveRingEntries` and `retiringRingSecrets` are used in the subscription transform. `mintRingSecret` creates the ring entry ids before save.
- **`@infrastructure/persistence/revision-plugin`**: provides the `revisionPlugin` applied to the subscription schema.
- **`@infrastructure/persistence/serialize`**: provides `applySerialization`.
- **`@domain-primitives/time`**: `DAY_SECONDS` is imported.
- **`repository.ts`**: the model comments say it does the following.
  - `disable` sets `autoDisabledAt`.
  - `recordOutcome` stamps `failingSince`.
  - `claimPending` and `claimForReplay` take the lease.
  - `applyOutcome` writes only while the caller's lease token still matches.
- **`src/modules/webhooks/services/publish.ts`**: the unique `{subscriptionId, eventId}` index makes its fan-out idempotent. Its read uses the `{disabledAt, eventTypes}` index.
- **Sweep**: the retry sweep reads the delivery collection (`sweep:webhook-retries`).

## Notes
- **Secrets**: the plaintext secret is never stored. Serialized subscriptions expose only ids and retiring info, never ciphertext.
- **Serialization order**: `secrets` is read and deleted inside `after`, not listed in `omit`, because `omit` runs before `after`.
- **Lean reads**: the secret ring `id` is a real schema field, so it survives `.lean()` reads where no virtual applies. The list path reads lean rows through `normalize`, not a presenter, which is why serialization lives in the transform.
- **Leases**: a lease (`leaseToken` + `leaseExpiresAt`) is an SQS-style visibility timeout. An expired lease makes an `in_flight` row claimable again, which is the crash-recovery path. Callers never set `in_flight` directly.
- **Privacy**: `ownerUserId` is stored as an id rather than an email (GDPR data minimisation), and it is omitted from the wire shape.
