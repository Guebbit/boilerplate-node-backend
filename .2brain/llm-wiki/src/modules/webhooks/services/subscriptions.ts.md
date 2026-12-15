---
source: src/modules/webhooks/services/subscriptions.ts
source_sha256: 20643b186724948510ab8fa2914cf9bd7849cb3df57bedf5c14710ab4f5d3879
context_sha256: ed144630353222bf46bd1a6461c660a7b78b23545045b8c435982a796bf0131d
generated_at: 2026-12-14T12:41:31.163679+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/services/subscriptions.ts

## Purpose
Subscription CRUD for the webhooks module: list, get, create, update, enable/disable, secret-ring actions (`createSecret`/`removeSecret`) and remove. Every read and write is scoped to `context.caller.tenantId`. `create` mints the ring's first secret. `update` covers only url, description and event filter.

## Key elements
- `SubscriptionWithMintedSecrets` — result shape holding the subscription plus plaintext secrets minted by this call, which are shown once. `secret` is set only by `create`. `newSecret` is set only by `createSecret`.
- `SubscriptionListFilters` — accepted list filters: `enabled`, `autoDisabled`, `sort`, `page`, `pageSize`.
- `list(context, filters)` — paginated, tenant-scoped search that attaches the caller's `actions` to each row. It maps `enabled` to the repository's inverted `disabled` filter. Sorting goes through the repository's `sortable` whitelist and defaults to newest first.
- `getById(id, context)` — returns the subscription with the caller's actions, or `undefined`. An unknown id and another tenant's id look the same.
- `create(body, context)` — the flow, in order:
  1. Reject unknown event types (422).
  2. Reject events the caller can't read (403 `WEBHOOK_EVENT_READ_REQUIRED`).
  3. Pre-check the tenant's count against the cap (409 `WEBHOOK_SUBSCRIPTION_LIMIT_REACHED`).
  4. Run the SSRF URL check.
  5. Mint the ring secret.
  6. Insert the row.
  7. Run `finalizeCreate`.
- `finalizeCreate` — after the insert, ranks the new row. If the rank is over the cap, it rolls the row back and rejects with 409. Otherwise it records the `ADMIN_WEBHOOK_SUBSCRIPTION_CREATED` audit and returns 201 with the plaintext secret.
- `insertionRank` / `rollbackOverCap` / `rejectLimitReached` — helpers for the cap race guard.
- `refuseUnsafeUrl` — runs `resolveSafeOutboundTarget` with a 5 s timeout (`URL_CHECK_TIMEOUT_MS`). On failure it returns a generic 422 on the `url` field.
- `refuseUnknownEvents` / `refuseUnreadableEvents` — 422 and 403 event-filter validators.
- The file also covers update, enable/disable, secret-ring actions and remove. Their code lies beyond the visible portion.

## Relationships
- `../repository` (`webhookSubscriptionRepository`) — persistence: `search`, `findByIdInTenant`, `count`, `deleteOne`. Its pagination type comes from `persistence/create-repository`.
- `../model` — supplies the `WebhookSubscriptionDocument` type.
- `../secrets` — `mintRingSecret`, `removeRingSecret` and `liveRingEntries` manage the secret ring.
- `../config` — `getWebhookSubscriptionCap()` gives the per-tenant limit.
- `adapters/ssrf-guard` — `resolveSafeOutboundTarget` and `SsrfRefusedError` for URL validation at input time.
- `adapters/logger` — logs refused URLs, including the reason and detail.
- `http/response` — `generateSuccess`, `generateReject` and `fieldError` build the envelopes.
- `i18n` (`index.ts`, `context.ts`) — `t()` supplies the translated messages.
- `observability/audit` (`recordAudit`), `observability/audit-changes` (`auditChanges`) and `../audit` (`webhooksAuditActions`) — audit trail for mutations.
- `persistence/changes` — `clearedOrValue` is imported, presumably for updates. The usage is not visible here.
- `./actions` — `standingOn`, `viewSubscription` and `withSubscriptionActions` attach per-caller `actions` to returned subscriptions.
- `./catalog` and `./read-refusal` — event-name validation, caller-readability checks, and the 403 rejection builder.

## Notes
- The URL check here is only a fail-fast. The delivery-time SSRF guard stays in force because DNS can change after this check passes.
- Callers see only that the URL was refused. The reason and resolved address go to the log, so probing doesn't reveal the internal network. A timeout is refused the same way.
- The cap is enforced twice (a pre-check count, then a post-insert `_id` rank) so concurrent creates can't exceed it. `_id` ordering decides which racing insert is rolled back.
- `finalizeCreate` uses `async`/`await` instead of `.then` chaining because TypeScript's contextual typing narrows the union return type incorrectly with `.then`.
- Plaintext secrets appear only in the response of the call that minted them.
- The audit entry stores a pointer to the configuring caller (`context.caller.id`), not their email.
