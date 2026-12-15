---
source: src/modules/webhooks/services/deliveries.ts
source_sha256: 7ca7d173cc95ec37dba5493133ba56cb2b5a433da6c6e32116ec53733d15ee76
context_sha256: 3658f01bcdb81fbc01b7897adf59e480de8a9a7ce6800ba0f9db733d5f51f8a9
generated_at: 2026-12-14T12:40:32.298246+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/deliveries.ts

## Purpose
Service layer for the webhook delivery log. It exposes three operations: a paged, filterable `list`, a single-row `get`, and a synchronous `replay` that re-sends one delivery. All three are scoped to the caller's tenant.

## Key elements
- **`DeliveryListFilters`**: the accepted query shape for `GET /webhooks/deliveries`. Its fields are `subscriptionId`, `status`, `page` and `pageSize`. It mirrors the parameters declared in `openapi.yaml`.
- **`list(context, filters)`**:
  - Searches `webhookDeliveryRepository` for the caller's tenant with `WEBHOOK_DELIVERY_SORT`. The log is newest first.
  - Remaps `subscriptionId` to the repository's `subscription` filter key, so the wire name and the field name can differ.
  - For each page it makes two extra reads: which of the page's subscriptions are enabled, and the subject id of each row whose event the caller may read.
  - Each returned row gets an optional `subjectId` and an `actions` object.
- **`get(id, context)`**:
  - Looks up one delivery in the caller's tenant.
  - Returns 404 (`generic.error-item-gone`) for an unknown id or another tenant's delivery.
  - Otherwise returns the delivery shaped like a list row, via `presentWebhookDelivery`.
- **`replay(id, context)`**: re-signs and re-POSTs one delivery against the subscription's current url and secret ring, updating the same row in place. Steps, in order:
  1. Find the delivery in the tenant, else 404.
  2. Check that the caller can read the event, else 403 through `rejectEventReadRequired`.
  3. Load the subscription, else 404 (`webhooks.subscription-not-found`).
  4. Refuse with 409 `WEBHOOK_SUBSCRIPTION_DISABLED` if the subscription is disabled.
  5. Take the lease with `claimForReplay`.
  6. Call `attemptDelivery`.
  7. Record the audit entry.
  8. Re-read the subscription's enabled state and return the presented delivery.
- **`rejectInProgress`** (private): the 409 `WEBHOOK_DELIVERY_IN_PROGRESS` response. It is used when the claim fails and when `attemptDelivery` returns nothing.
- **`subscriptionIdOf`** (private): `String(row.subscriptionId)`. Lean rows carry an ObjectId even though the wire type says string.

## Relationships
- **`src/modules/webhooks/repository.ts`**: supplies `webhookDeliveryRepository` (`search`, `subjectIdsOf`, `findByIdInTenant`, `claimForReplay`), `webhookSubscriptionRepository` (`findEnabledIdsAmong`, `findById`) and `WEBHOOK_DELIVERY_SORT`. `src/infrastructure/persistence/create-repository.ts` provides the `PaginatedResult` type.
- **`src/modules/webhooks/services/attempt.ts`**: `attemptDelivery` performs the actual HTTP attempt and its bookkeeping. It is shared with the queued path.
- **`src/modules/webhooks/services/actions.ts`**: `standingOn` and `deliveryActions` compute the per-row `actions` and the caller's read standing.
- **`src/modules/webhooks/services/catalog.ts`** and **`src/modules/webhooks/services/read-refusal.ts`**: `unreadableEventTypes` finds events the caller can't read. `rejectEventReadRequired` builds the 403 for them.
- **`src/modules/webhooks/presenters.ts`**: `presentWebhookDelivery` shapes the single-row responses.
- **`src/modules/webhooks/audit.ts`** and **`src/infrastructure/observability/audit.ts`**: `replay` calls `recordAudit` with the replayed-delivery audit action from `webhooksAuditActions`.
- **`src/infrastructure/http/response.ts`**: `generateSuccess` and `generateReject`, plus the `ResponseSuccess` and `ResponseReject` types.
- **`src/infrastructure/i18n/index.ts`**: `t()` supplies the error messages.
- **`src/modules/webhooks/services/index.ts`**: the services barrel, presumably the entry point for these functions.
- **Tests**: `src/modules/webhooks/tests/integration/delivery-log.test.ts` and `src/modules/webhooks/tests/integration/delivery.test.ts` are the integration tests for this area.

## Notes
- **Replay uses current config.** It targets the subscription's current url and secret ring, not those the row was first attempted with.
- **No manual attempt bump.** `replay` leaves the `attempt` counter to `attemptDelivery`, because bumping it here would double-count the single HTTP attempt.
- **Order matters in `replay`.** The subscription lookup and the disabled check come before the claim. Claiming and then answering 404 would leave the row `in_flight` under a 60s lease until the sweep reclaims it as `exhausted`.
- **The claim prevents double sends.** The lease is the same one a queued attempt takes, so a replay can't double-send a delivery a live worker is mid-attempt on.
- **Read permission is enforced.** A caller who can't read the event can't replay it, since a narrowed-then-redirected stream would otherwise leak the payload.
- **Enabled state is re-read after the attempt.** A failed replay that exhausts the chain can trip the auto-disable guard, and `actions.replay` must reflect that.
- **`list` doesn't check read permission per row.** It only uses `standing.reads` to decide which rows get a `subjectId`. `get` and `replay` pass the read flag to `presentWebhookDelivery` instead.
