---
source: src/modules/webhooks/openapi.yaml
source_sha256: 601417713e4f6548f250a533214005b11ae26621a5db364af0fdfe96a3233a52
context_sha256: ec1c2f9e56113e5506970e73380be2c3cda9e451606dd5511ef09fe5e11339a4
generated_at: 2026-12-25T00:39:43.817563+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract (`webhooks — module contract`, version `0.1.0`) for the webhooks module. It describes outbound webhook subscriptions, the delivery log, replay, and the public event catalogue. All operations are filed under a single `Webhooks` tag (`x-family: Core`).

## Key elements
- **`tags`**: declares `Webhooks`, the only tag this module's operations use.
- **`x-error-codes` (top level)**: module-specific error catalogue, each with an HTTP status and description:
  - 409: `WEBHOOK_DELIVERY_IN_PROGRESS`, `WEBHOOK_SUBSCRIPTION_LIMIT_REACHED`, `WEBHOOK_SUBSCRIPTION_ALREADY_ENABLED`, `WEBHOOK_SUBSCRIPTION_ALREADY_DISABLED`, `WEBHOOK_SUBSCRIPTION_DISABLED`
  - 403: `WEBHOOK_EVENT_READ_REQUIRED`
- **`/webhooks/subscriptions`**
  - `GET` (`listWebhookSubscriptions`): lists the tenant's subscriptions. It takes `PageParam` and `PageSizeParam`, a JSON:API-style `sort` (comma-separated, `-` for descending), and the boolean filters `enabled` and `autoDisabled`. It never returns a secret.
  - `POST` (`createWebhookSubscription`): creates a subscription and returns the first secret in plaintext, once. It returns 201 with a `Location` header and the `WebhookSubscriptionCreated` schema.
- **`/webhooks/subscriptions/{id}`**
  - `GET` (`getWebhookSubscription`): returns one subscription, never a secret. It returns 404 for an id outside the tenant.
  - `PUT` (`replaceWebhookSubscription`): full replace of url, description and eventTypes. An omitted `description` is cleared.
  - `PATCH` (`updateWebhookSubscription`): partial update. It accepts `application/json` and `application/merge-patch+json`.
  - `PUT` and `PATCH` leave the secret ring and the enabled state alone.
  - Beyond the visible portion, the path also lists `delete` in `x-versioned`.
- **Schemas referenced** (`#/components/schemas/...`): `WebhookSubscription`, `WebhookSubscriptionsResponse`, `WebhookSubscriptionCreated`, `WebhookSubscriptionSort`, `CreateWebhookSubscriptionRequest`, `ReplaceWebhookSubscriptionRequest`, `UpdateWebhookSubscriptionRequest`.
- **Security**: operations accept `bearerAuth`, `apiKeyAuth` or `personalTokenAuth`, with scopes such as `read:WebhookSubscription`, `create:WebhookSubscription` and `update:WebhookSubscription`.

## Relationships
- **`shared/contracts/openapi.root.yaml`**: the source of shared building blocks, referenced by relative `$ref`. These are the parameters `PageParam`, `PageSizeParam` and `IdPathParam`, the `Location` header, and the responses `Unauthorized`, `Forbidden`, `NotFound`, `Conflict` and `ValidationError`.
- **`asyncapi.domain-events.yaml` / `asyncapi.internal.yaml`**: no references to these are visible in the shown portion of the file.

## Notes
- `x-versioned` on a path is a bundler directive. On `/webhooks/subscriptions` it lists `[post]` and adds `ETag` and `Content-Location` to the 2xx answers. On `/webhooks/subscriptions/{id}` it lists `[get, put, patch, delete]` and adds an `If-Match` parameter and a 412 to the writes, and `ETag` to the 200s. These are not written out in the operations.
- Operation-level `x-error-codes` map a status to the codes it can carry. Examples are 403 `WEBHOOK_EVENT_READ_REQUIRED` and 409 `WEBHOOK_SUBSCRIPTION_LIMIT_REACHED` on `POST`.
- Subscription `url` must be `https://` and must not resolve to a private, loopback or link-local address.
  - The check runs on create and on `PUT`/`PATCH` when `url` changes, and again on every delivery.
  - A refusal is a 422 with `errors[].details` of `{ field: url }` and no reason.
- Creating or changing a subscription's filter requires the caller to hold the read rule of every event it carries.
  - `*` requires all of them.
  - For `PUT` and `PATCH`, the rule covers both the stored and the new filter.
  - A description-only `PATCH` is not checked.
- Secret rotation, drop, enable and disable go through separate action routes, for example `POST .../{id}/secrets`. Those are not in the shown portion.
