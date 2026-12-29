---
source: src/modules/webhooks/services/subscriptions.ts
source_sha256: 55cd8711f9e79a4451dd4402db9a3d4caaa6443178ebf2555ec9c70eab69508d
context_sha256: b545c5f75df133cc15a66c82ccd2440bc4775d395c91a16b0a3d322cbdacf729
generated_at: 2026-12-29T06:40:55.350569+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/subscriptions.ts

## Purpose
Service layer for webhook subscription CRUD. It covers listing, fetching, creating, updating, enabling and disabling, adding and removing secrets in the ring, reading a secret, and deleting. Every read and write is scoped to `context.caller.tenantId`. Create and update also validate the URL and the event filter before anything is stored.

## Key elements
- `SubscriptionWithMintedSecrets`: result shape holding the subscription plus an optional plaintext `secret` (set only by `create`) or `newSecret` (set only by `createSecret`).
- `SubscriptionListFilters`: accepted list filters (`enabled`, `autoDisabled`, `sort`, `page`, `pageSize`).
- `list(context, filters)`: paginated, tenant-scoped search. It maps `enabled` to the repository's inverse `disabled` filter and decorates each row with the caller's `actions`.
- `getById(id, context)`: returns the subscription with the caller's actions. It returns `undefined` for an unknown id or another tenant's id.
- `create(body, context)`: validates, enforces the per-tenant cap, mints the ring's first secret, inserts the row and returns 201 with the plaintext secret.
- `refuseUnsafeUrl`: private. Runs `resolveSafeOutboundTarget` with a 5 s timeout (`URL_CHECK_TIMEOUT_MS`). On any failure it logs the reason and detail, then returns a generic 422 on the `url` field.
- `refuseUnknownEvents`: private. Returns a 422 on `eventTypes` for names missing from the catalogue.
- `refuseUnreadableEvents`: private. Returns a 403 `WEBHOOK_EVENT_READ_REQUIRED` when the caller can't read an event they're subscribing to (`*` means every event).
- `rejectLimitReached`, `insertionRank`, `rollbackOverCap`, `finalizeCreate`: private helpers for the cap and race guard (see Notes).
- The file also imports helpers for update, enable/disable, secret-ring and remove operations (`clearedOrValue`, `decryptRingSecret`, `liveRingEntries`, `removeRingSecret`, `auditChanges`). Their implementations are beyond the visible portion.

## Relationships
- `../repository` (`webhookSubscriptionRepository`): provides `search`, `findByIdInTenant`, `count`, `create` and `deleteOne`. The repository type `PaginatedResult` comes from `infrastructure/persistence/create-repository.ts`.
- `infrastructure/adapters/ssrf-guard.ts`: `resolveSafeOutboundTarget` and `SsrfRefusedError` back the input-time URL check. Delivery re-checks the URL because DNS can change.
- `infrastructure/http/response.ts`: `generateSuccess`, `generateReject` and `fieldError` build the response envelopes.
- `infrastructure/i18n` (`t`): localizes error messages.
- `infrastructure/adapters/logger.ts`: logs refused URLs.
- `infrastructure/observability/audit.ts` (`recordAudit`) and `../audit` (`webhooksAuditActions`): record the create audit event. `audit-changes.ts` and `persistence/changes.ts` are imported for update auditing and clearing fields.
- `../config`: `getWebhookSubscriptionCap()` supplies the tenant subscription limit.
- `../model`: `WebhookSubscriptionDocument` type.
- `../secrets`: ring helpers for minting, decrypting, listing and removing secrets.
- `./catalog`, `./read-refusal`, `./actions`: event-name validation, the read-refusal response, and the per-caller `actions` decoration (`standingOn`, `viewSubscription`, `withSubscriptionActions`).
- `controllers/get-subscription-secret.ts` is a graph neighbor, presumably a consumer of this service.

## Notes
- **Cap is checked twice.** `create` counts before inserting. After inserting, `finalizeCreate` ranks the new row by `_id` (`insertionRank`) and deletes it if it ranks over the cap. `_id` order is not save order, so a rare extra subscription can survive the race. The code accepts this.
- **URL refusals are deliberately opaque.** The caller sees only a generic 422. The reason and resolved detail go to the log, so a prober can't map the internal network. A timeout is treated as a refusal.
- **`finalizeCreate` uses `async`/`await`** rather than `.then` chains, against the repo's usual style. TypeScript's contextual typing narrows the `.then` callback to one branch of the returned union.
- **Not-found and cross-tenant are indistinguishable.** `getById` returns `undefined` in both cases.
- **`ownerUserId` is a pointer to the user** (`context.caller.id`), never an email.
