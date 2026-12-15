---
source: src/modules/webhooks/openapi.yaml
source_sha256: 0677b5ac08ebd2d4aa7fe8184bcb601e62878246fe88562147c31ab6eec87d1f
context_sha256: c09c634bebb8a2ee3dbe6590584e05e43f44e3abd6b0897dd9f5bad1d0c33cce
generated_at: 2026-12-14T12:38:04.384609+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract (v0.1.0, titled "webhooks — module contract") for the webhooks module. It describes the outbound webhook subscription API, the delivery log, replay, and the public event catalogue. All operations use the single `Webhooks` tag (`x-family: Core`).

## Key elements
- **`x-error-codes` (top level)**: module-specific error codes, each with an HTTP status and description:
  - 409: `WEBHOOK_DELIVERY_IN_PROGRESS`, `WEBHOOK_SUBSCRIPTION_LIMIT_REACHED`, `WEBHOOK_SUBSCRIPTION_ALREADY_ENABLED`, `WEBHOOK_SUBSCRIPTION_ALREADY_DISABLED`, `WEBHOOK_SUBSCRIPTION_DISABLED`
  - 403: `WEBHOOK_EVENT_READ_REQUIRED`
- **`/webhooks/subscriptions`**
  - `GET` (`listWebhookSubscriptions`): lists the tenant's subscriptions. It supports `PageParam` and `PageSizeParam`, a JSON:API-style `sort` (e.g. `-createdAt,url`), and `enabled` and `autoDisabled` filters. It never returns a secret.
  - `POST` (`createWebhookSubscription`): creates a subscription and returns the ring's first secret in plaintext, once. `url` must be `https://` and must not resolve to a private, loopback or link-local address. Refusals are a 422 on field `url`. It can return 403 `WEBHOOK_EVENT_READ_REQUIRED` and 409 `WEBHOOK_SUBSCRIPTION_LIMIT_REACHED`. The 201 response carries a `Location` header.
- **`/webhooks/subscriptions/{id}`**
  - `GET` (`getWebhookSubscription`): returns one subscription. It returns 404 for an unknown id or one in another tenant.
  - `PUT` (`replaceWebhookSubscription`): full replace of url, description and eventTypes. An omitted `description` is cleared.
  - `PATCH` (`updateWebhookSubscription`): partial update. It accepts `application/json` and `application/merge-patch+json`.
  - Both `PUT` and `PATCH` leave the secret ring and the enabled state untouched. Those are changed through separate action routes (described as "below", beyond the visible portion).
- **Security**: each operation requires `bearerAuth` or `apiKeyAuth` with scopes of the form `read:`, `create:` or `update:WebhookSubscription`.
- **Schemas** referenced from `#/components/schemas`: `WebhookSubscription`, `WebhookSubscriptionsResponse`, `WebhookSubscriptionCreated`, `WebhookSubscriptionSort`, `CreateWebhookSubscriptionRequest`, `ReplaceWebhookSubscriptionRequest`, `UpdateWebhookSubscriptionRequest`.

## Relationships
- **`shared/contracts/openapi.root.yaml`**: supplies the shared `PageParam`, `PageSizeParam` and `IdPathParam` parameters, the `Location` header, and the standard responses (`Unauthorized`, `Forbidden`, `NotFound`, `Conflict`, `ValidationError`), all via relative `$ref`.
- **`src/modules/webhooks/asyncapi.domain-events.yaml`, `asyncapi.internal.yaml`, `authorization.yaml`**: sibling webhooks-module contracts. The visible part of this file does not reference them directly.
- **`src/modules/api-keys/openapi.yaml`**: the visible content shows no direct reference to this file. The `apiKeyAuth` scheme is used here.

## Notes
- `x-versioned` is a bundler extension. On `/webhooks/subscriptions` it applies to `post` and adds `ETag` and `Content-Location` to the 2xx answers. On `/webhooks/subscriptions/{id}` it applies to `get`, `put`, `patch` and `delete`, and adds an `If-Match` parameter and a 412 to the writes, plus `ETag` to the 200s. These headers are not written out in the file.
- Per-operation `x-error-codes` map a status to the codes it can return, for example `'403': [WEBHOOK_EVENT_READ_REQUIRED]`.
- Creating a subscription requires the read rule of every event in its filter, and `*` requires all of them. The descriptions point to `GET /webhooks/events` (which marks each event with `actions.subscribe`) and to each event's `x-read-rule` declaration for those rules.
- `PUT` and `PATCH` that change `url` or `eventTypes` need the read rule for the events in both the stored and the new filter. A description-only `PATCH` is not checked.
- The `url` host is resolved at create and update time and again on every delivery, because DNS can change.
- Secrets appear in plaintext only in the response of the call that minted it: `POST` here, or `POST .../{id}/secrets`.
