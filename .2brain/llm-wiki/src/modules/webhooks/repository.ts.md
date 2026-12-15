---
source: src/modules/webhooks/repository.ts
source_sha256: 30b26eb6a0f6520bd6e8428b81aa8210088e686f0343d26bbdd9f987bb71d13b
context_sha256: 85e2d2dc2078da65c1ef0d6f94e323d4030ee9ba129c10183df5a10223747b36
generated_at: 2026-12-14T12:38:33.176947+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/repository.ts

## Purpose
Defines the Mongoose-backed repositories for the two webhook collections, `webhooksubscriptions` and `webhookdeliveries`. It builds on the generic `createRepository` factory and adds the queries the factory has no shape for: tenant-narrowed lookups, failure-streak bookkeeping, and atomic lease-based claims on delivery rows.

## Key elements
- **`StoredWebhookSubscription`**: the wire `WebhookSubscription` without `actions`. `src/modules/webhooks/services/actions.ts` adds those after the read, because they depend on the caller.
- **`webhookSubscriptionRepository`**: the factory CRUD plus these extras. Its type is annotated explicitly to avoid TS7056.
  - `reencrypt`
  - `findEnabled`: reads every subscription with `disabledAt: null`, so events can be matched in memory.
  - `findEnabledIdsAmong`: one `$in` read that returns the set of enabled ids among the given ids.
  - `findByIdInTenant`: filters by tenant in the query, so a wrong-tenant id and an unknown id both return `null`.
  - `recordOutcome`: on success it resets `consecutiveFailures` and unsets `failingSince`. On failure it calls `recordFailure`.
  - `disable`: sets `disabledAt` and `autoDisabledAt`, only if `disabledAt` is still `null`.
  - `forgetOwner`: unsets `ownerUserId` on all of an account's subscriptions, inside a given `ClientSession`.
- **`recordFailure`** (internal): runs two writes. The first stamps `failingSince` only when it doesn't exist yet. The second does an atomic `$inc` of `consecutiveFailures` and returns the updated document.
- **Delivery repository**: built from `createRepository` over `webhookDeliveryModel`, with search on `subscription` (`subscriptionId`), `status` and `eventType`. The part of the file shown doesn't include its export name or its full member list.
- **`WEBHOOK_DELIVERY_SORT`**: `{ createdAt: -1, _id: -1 }`, newest first with `_id` breaking ties.
- **`findDeliveryByIdInTenant`**: the tenant-narrowed delivery lookup, same approach as for subscriptions.
- **`subjectIdsOf`**: one read that returns a `Map` of delivery id to `subjectId`. The model's serializer omits that field, so this is the only way to read it.
- **`claimPending`**: atomically moves a row from `pending` to `in_flight`, or reclaims an `in_flight` row whose lease has expired. It returns the row under a fresh lease, or `null`.
- **`claimForReplay`**: the admin replay's claim. It takes the same lease over any status except a row under a live lease. This lets it re-send rows already at a terminal status.
- **`lease()` / `LEASE_DURATION_MS`**: generates a `randomUUID` `leaseToken` and a `leaseExpiresAt` one minute out (`MINUTE_MS`).

## Relationships
- **`@infrastructure/persistence/create-repository`**: supplies `createRepository`, `toObjectId` and the `Repository` type that both repositories are built from.
- **`@infrastructure/persistence/changes`**: `setAndUnset` is imported here. The visible part of the file doesn't show where it is used.
- **`@infrastructure/security/reencrypt`**: supplies `reencryptOf`, `ReencryptSpec` and `ReencryptReport`, which back the subscription repository's `reencrypt`. `src/modules/webhooks/services/reencrypt.ts` is a neighbor and probably drives it, but the visible code doesn't confirm that.
- **`./model`**: supplies the Mongoose models, the transform functions and the document types.
- **`@domain-primitives/time`**: supplies `MINUTE_MS` for the lease length.
- **`src/modules/webhooks/services/*`** (subscriptions, publish, deliveries, attempt, sweep, actions, reencrypt), plus `presenters.ts`, `metrics.ts` and `scenarios/webhooks.ts`: neighbors in the graph. Some of the doc comments name them directly:
  - `src/modules/webhooks/services/subscriptions.ts` uses the tenant-scoped lookup.
  - `src/modules/webhooks/services/actions.ts` adds `actions` to stored rows.
  - The sweep uses the stranded-lease claim.
  - The `claimPending` doc says its returned `leaseToken` is read for `applyOutcome`.

## Notes
- **Subscription bookkeeping writes:** they use `timestamps: false`. Delivery bookkeeping therefore doesn't change `updatedAt` or the edit counter that `If-Match` compares.
- **Failure recording:** `recordFailure` runs the `failingSince` stamp before the `$inc`, so the returned document reflects both. It deliberately avoids an aggregation-pipeline update.
- **`disable`:** it is conditional on `disabledAt: null`. A second exhausted delivery can't overwrite the real timestamp, and an operator-paused subscription isn't relabelled as auto-disabled.
- **Lease duration:** it is set well above the 10s transport timeout. A crashed worker's row therefore gets picked up again by the sweep reasonably soon.
- **Claims:** they use a single `findOneAndUpdate` so the read and the write happen in one atomic step.
