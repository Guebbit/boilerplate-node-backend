---
source: src/modules/webhooks/controllers/post-subscription-secret.ts
source_sha256: 732ddf52f9c8e17c0d08acd3d580a809491229f4ce3ef999760f84dd557a9bb1
context_sha256: aaeab0c4137b8ceb2a98e80f0c6c464a116d5542e75de704f74ba26d30afd602
generated_at: 2026-12-14T12:35:38.394112+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/post-subscription-secret.ts

## Purpose
Express controller for `POST /webhooks/subscriptions/:id/secrets`. It mints a new secret for an existing webhook subscription and returns the plaintext once, in `newSecret`. The old secret stays active until it is removed through `DELETE .../secrets/:secretId`, so secrets can be rotated without downtime.

## Key elements
- `createWebhookSubscriptionSecret(request, response)` is the only export. It is the route handler, and it works in these steps:
  1. It reads the subscription id with `requireId`. If the id is missing or invalid, it responds with a not-found using the message key `generic.error-item-gone` and returns.
  2. It builds the tenant and caller context with `tenantCallerContextOf(request)`.
  3. It calls `webhooksService.createSubscriptionSecret(id, context)`.
  4. If the result is refused, `refused(response, result)` handles the response and the handler returns.
  5. Otherwise it builds a caller-aware view with `viewSubscription(result.data.subscription, context.caller)`.
  6. It calls `answerAsResource(response, subscription, '/webhooks/subscriptions/<id>')`. This sets the subscription's new tag and the resource it belongs to (RFC 9110 §8.8.3).
  7. It sends `successResponse<WebhookSubscriptionCreated>` with the subscription view plus `newSecret`.
  8. Any rejection goes to `catchAs(response, 'createWebhookSubscriptionSecret')`.

## Relationships
- `src/infrastructure/http/controller.ts` provides `catchAs`, the error wrapper, and `refused`, which detects and answers a refused service result.
- `src/infrastructure/http/ids.ts` provides `requireId`, which validates the `:id` path parameter.
- `src/infrastructure/http/request.ts` provides `tenantCallerContextOf`, which supplies the context passed to the service and the `caller` used for the view.
- `src/infrastructure/http/preconditions.ts` provides `answerAsResource`, which sets the resource tag and location headers.
- `src/infrastructure/http/response.ts` provides `successResponse`, which sends the final payload.
- `src/modules/webhooks/services/index.ts` exports `webhooksService`, whose `createSubscriptionSecret` does the actual work.
- `src/modules/webhooks/services/actions.ts` provides `viewSubscription`, which shapes the subscription for the caller.
- `src/types/index.ts` provides the `WebhookSubscriptionCreated` response type.
- `src/modules/webhooks/routes.ts` is the neighbor that wires this handler to the route. This is inferred from the documented route and the graph edge, not shown in this file.

## Notes
- The plaintext secret appears only in this response. `answerAsResource` receives the subscription view without `newSecret`, and the secret is added only to the response body.
- The handler returns `undefined` on early exits, and the helpers have already written the response by then.
