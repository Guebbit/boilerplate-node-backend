---
source: src/modules/webhooks/repository.ts
source_sha256: 30b26eb6a0f6520bd6e8428b81aa8210088e686f0343d26bbdd9f987bb71d13b
context_sha256: 362389d84caadb4e216dad343729e08f66440b1fa52f0a59cd75c03eb15da777
generated_at: 2026-12-29T06:40:01.926468+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/repository.ts

## Purpose
Defines the Mongo repositories for the two webhook collections (`webhooksubscriptions` and `webhookdeliveries`). It builds on the shared `createRepository` factory and adds the queries the factory has no shape for. These include atomic delivery claims for the queued/sweep and admin-replay paths, and finding every enabled subscription an event might match.

## Key elements
- **`StoredWebhookSubscription`**: the wire `WebhookSubscription` minus `actions`. `services/actions.ts` adds `actions` after the read, because they depend on the caller.
- **`webhookSubscriptionRepository`**: the factory CRUD plus these extras. The list can filter by `disabled` and `autoDisabled` (presence of `disabledAt` and `autoDisabledAt`) and sort by `createdAt` or `url`. It is explicitly typed to avoid TS7056.
  - `reencrypt`: from `reencryptOf(model)`.
  - `findEnabled`: reads every subscription with `disabledAt: null`.
  - `findEnabledIdsAmong`: one `$in` read that returns a `Set` of the enabled ids among a page of subscription ids.
  - `findByIdInTenant`: finds by id and tenant in the query itself.
  - `recordOutcome`: on success, resets `consecutiveFailures` and unsets `failingSince`. On failure, it delegates to `recordFailure`.
  - `disable`: sets `disabledAt` and `autoDisabledAt`, only if `disabledAt` is still null.
  - `forgetOwner`: unsets `ownerUserId` on all of an erased user's subscriptions, inside the caller's `ClientSession`.
- **`WEBHOOK_DELIVERY_SORT`**: `{ createdAt: -1, _id: -1 }`, newest first with `_id` breaking ties.
- **Delivery repository** (`deliveryBase`): factory CRUD with `subscription` as an object-id filter and `status` and `eventType` as exact filters.
- **`findDeliveryByIdInTenant`**: the tenant-scoped delivery lookup.
- **`subjectIdsOf`**: a bulk read of `subjectId` for a list of delivery ids, returned as a `Map`. Rows without a `subjectId` are omitted.
- **`claimPending`**: atomically moves a `pending` row, or an `in_flight` row whose lease has expired, to `in_flight` under a fresh lease. It returns `null` otherwise.
- **`claimForReplay`**: the admin path. It takes the same lease over any status except a row under a live lease.
- **`lease()` / `LEASE_DURATION_MS`**: issues a `randomUUID` `leaseToken` and a `leaseExpiresAt` one minute out (`MINUTE_MS`).

The delivery repository's export and any helpers after `claimForReplay` are not visible in this excerpt. For example, `applyOutcome` is referenced in a docblock.

## Relationships
- **`infrastructure/persistence/create-repository.ts`**: supplies `createRepository`, `toObjectId` and the `Repository` type that both repositories build on.
- **`infrastructure/persistence/changes.ts`**: `setAndUnset` is imported here.
- **`infrastructure/security/reencrypt.ts`**: supplies `reencryptOf`, `ReencryptSpec` and `ReencryptReport` for the subscription `reencrypt` method. `services/reencrypt.ts` is the corresponding service.
- **`domain-primitives/time.ts`**: supplies `MINUTE_MS` for the lease duration.
- **`model.ts`**: supplies the Mongoose models, the `apply…Transform` functions and the document types.
- **Services** (`subscriptions.ts`, `deliveries.ts`, `publish.ts`, `attempt.ts`, `sweep.ts`, `actions.ts`, `reencrypt.ts`): the consumers of this module. Per its docblocks:
  - `services/subscriptions.ts` relies on the tenant-scoped lookups.
  - `services/actions.ts` adds `actions` to stored subscriptions.
  - The sweep and attempt flows use the claims, and `applyOutcome` reads `leaseToken`.
- **`metrics.ts`, `presenters.ts` and the contract test**: graph neighbors, but this excerpt shows no direct interaction with them.

## Notes
- **Tenant scoping.** `findByIdInTenant` and `findDeliveryByIdInTenant` filter by tenant in the query. A wrong-tenant id and an unknown id both return `null`, so callers cannot tell them apart.
- **Failure recording takes two writes.** The first stamps `failingSince` only if it is absent. The second does an atomic `$inc` of `consecutiveFailures` and returns the updated document. Both pass `timestamps: false`, so delivery bookkeeping does not change `updatedAt` or the edit counter that `If-Match` compares.
- **`disable`.** It is conditional on `disabledAt: null`, so a second exhausted delivery cannot re-stamp `disabledAt`. It also keeps an operator-paused subscription from being relabelled as auto-disabled.
- **Claims.** They use `findOneAndUpdate` so the read and write are one atomic step. `claimPending` refuses terminal rows, while `claimForReplay` can reclaim them.
- **Delivery `subjectId`.** The model's serializer omits it from rows, so `subjectIdsOf` is the only way to read it.
- **Subscription count.** `findEnabled` reads the whole enabled table once per published event and relies on a per-tenant subscription cap to keep it small. Matching is done in memory by `domain/event-filter.ts`.
