---
source: src/modules/webhooks/controllers/post-subscription.ts
source_sha256: 8a73021a3c8df1caa893379b2a743f215720cbe26a834a7d915b9011144c8b5a
context_sha256: 48afe8f6d926819050fa30cfdc22040db8d33b5cd86641eac542a4212d7a3475
generated_at: 2026-12-14T12:35:50.951819+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/post-subscription.ts

## Purpose
Express controller for `POST /webhooks/subscriptions`. It validates the request body, creates a webhook subscription through the webhooks service, and replies `201 Created` with the new subscription plus its one-time secret.

## Key elements
- `createWebhookSubscription(request, response)`: the only export, and the route handler.
  - Parses `request.body` with `parseBody(CreateWebhookSubscriptionBody, ...)`. It returns early if parsing fails, because `parseBody` has already written the error response.
  - Builds the caller context with `tenantCallerContextOf(request)`.
  - Calls `webhooksService.createSubscription(body, context)`.
  - If `refused(response, result)` reports a refusal, it stops there.
  - Otherwise it projects the result with `viewSubscription(result.data.subscription, context.caller)` and builds the location `/webhooks/subscriptions/{id}`.
  - Calls `answerAsResource(response, subscription, location)` to set the resource's real tag and location (RFC 9110 §8.8.3).
  - Calls `createdResponse<WebhookSubscriptionCreated>` with `{ ...subscription, secret: result.data.secret }` and the location.
  - Any rejection goes to `catchAs(response, 'createWebhookSubscription')`.

## Relationships
- `src/infrastructure/http/controller.ts`: provides `parseBody`, `refused` and `catchAs`.
- `src/infrastructure/http/request.ts`: provides `tenantCallerContextOf`, which supplies the tenant and caller context.
- `src/infrastructure/http/response.ts`: provides `createdResponse`.
- `src/infrastructure/http/preconditions.ts`: provides `answerAsResource`.
- `src/modules/webhooks/services/index.ts`: provides `webhooksService`, whose `createSubscription` does the creation.
- `src/modules/webhooks/services/actions.ts`: provides `viewSubscription`, which shapes the subscription for the caller.
- `src/types/index.ts`: provides the `CreateWebhookSubscriptionRequest` and `WebhookSubscriptionCreated` types.
- `src/modules/webhooks/routes.ts`: the neighbor that registers this handler. This page doesn't show the wiring.

## Notes
- The body is validated with the `CreateWebhookSubscriptionBody` zod schema, imported from `@api/schemas.zod`.
- The `secret` is added only to the creation response body. The tag set by `answerAsResource` is for the subscription without the secret.
- `url` must be `https://`. The generated schema enforces this with its own `pattern` (see `openapi.yaml`). The check is repeated on every delivery against the resolved IP, because DNS can change after creation. See `docs/understand/defences/ssrf.md#making-the-server-fetch`.
- The handler returns early without a value on validation failure or refusal. All error responses are written by the shared helpers, not this file.
