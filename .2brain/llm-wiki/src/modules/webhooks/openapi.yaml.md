---
source: src/modules/webhooks/openapi.yaml
source_sha256: 612d614628c8ef59cb6b5bd4917e6e6524c2bbb6c168b45b3cb5e2939fa24b70
context_sha256: 5b62a36368caf02a597f01b495693136567bfae6d0a7afc0fbf6e303277cf444
generated_at: 2026-12-29T06:39:42.002047+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract (v0.1.0, titled "webhooks — module contract") for the webhooks module. It describes outbound webhook subscriptions, the delivery log, replay, and the public event catalogue. All operations are filed under a single `Webhooks` tag (`x-family: Core`).

## Key elements
- **`x-error-codes` (top level)**: module-specific error codes with their HTTP status:
  - `WEBHOOK_DELIVERY_IN_PROGRESS` (409)
  - `WEBHOOK_SUBSCRIPTION_LIMIT_REACHED` (409)
  - `WEBHOOK_SUBSCRIPTION_ALREADY_ENABLED` (409)
  - `WEBHOOK_SUBSCRIPTION_ALREADY_DISABLED` (409)
  - `WEBHOOK_SUBSCRIPTION_DISABLED` (409)
  - `WEBHOOK_EVENT_READ_REQUIRED` (403)
- **`/webhooks/subscriptions`**
  - `GET` (`listWebhookSubscriptions`): paged list with `sort`, `enabled` and `autoDisabled` filters. It never returns a secret.
  - `POST` (`createWebhookSubscription`): creates a subscription and mints the first secret, returned in plaintext. It accepts an optional `Idempotency-Key` and returns 201 with a `Location` header.
- **`/webhooks/subscriptions/{id}`**
  - `GET` (`getWebhookSubscription`): returns one subscription. It returns 404 for another tenant's id.
  - `PUT` (`replaceWebhookSubscription`): full replace of url, description and eventTypes.
  - `PATCH` (`updateWebhookSubscription`): partial update of the same fields.
  - `PUT` and `PATCH` never touch the secret ring or the enabled state.
- **Schemas referenced** under `#/components/schemas`: `WebhookSubscription`, `WebhookSubscriptionsResponse`, `WebhookSubscriptionCreated`, `WebhookSubscriptionSort`, `CreateWebhookSubscriptionRequest` and `ReplaceWebhookSubscriptionRequest`.
- **Security**: operations accept `bearerAuth`, `apiKeyAuth` or `personalTokenAuth`. Scopes take the form `read:`, `create:` or `update:WebhookSubscription`.
- **Shared references**: parameters, responses and headers are `$ref`'d from `../../../shared/contracts/openapi.root.yaml`. These include `PageParam`, `PageSizeParam`, `IdPathParam`, `IdempotencyKeyHeader`, `Unauthorized`, `Forbidden`, `NotFound`, `Conflict`, `ValidationError` and `Location`.

## Relationships
- The `WEBHOOK_EVENT_READ_REQUIRED` description points to `asyncapi.public.yaml`, where each event declares its read rule in `x-read-rule`. That file is not among the listed neighbors. `GET /webhooks/events` marks each event with `actions.subscribe`.
- `src/modules/webhooks/authorization.yaml`, `module.ts` and the `asyncapi.*` neighbors (`asyncapi.domain-events.yaml`, `asyncapi.internal.yaml`, and `src/modules/users/asyncapi.webhooks.yaml`) are related through the dependency graph. The visible portion of this file does not show how they connect.
- Shared building blocks come from `shared/contracts/openapi.root.yaml`.

## Notes
- `x-versioned` is a bundler directive, not standard OpenAPI.
  - On `/webhooks/subscriptions` it lists `[post]`. The bundler adds `ETag` and `Content-Location` to the 2xx answers.
  - On `/webhooks/subscriptions/{id}` it lists `[get, put, patch, delete]`. The bundler adds an `If-Match` parameter and a 412 response to the writes, and `ETag` to the 200s.
  - These therefore don't appear in the file itself.
- Creating or changing a subscription requires the caller to hold the read rule of every event in the filter, and `*` needs all of them. Otherwise the call fails with 403 `WEBHOOK_EVENT_READ_REQUIRED`. `PUT`, and a `PATCH` that carries `url` or `eventTypes`, check both the stored filter and the new one. A description-only `PATCH` is not checked.
- `url` must be `https://` and must not resolve to a private, loopback or link-local address. The check runs on create, on `PUT`/`PATCH` when `url` changes, and again on every delivery. A refusal is a 422 naming the field `url` and giving no reason.
- A repeated `POST` with the same `Idempotency-Key` replays the first answer without `secret`. Callers get a secret through `GET .../{id}/secrets/{secretId}` or `POST .../{id}/secrets`.
- Operations can also declare per-operation `x-error-codes`, keyed by status. For example, `POST` lists `IDEMPOTENCY_IN_FLIGHT` and `IDEMPOTENCY_KEY_MISMATCH`, which are defined elsewhere.
- The content shown covers only part of the file. The secrets, enable/disable, delivery log, replay and events routes mentioned in descriptions are not documented here.
