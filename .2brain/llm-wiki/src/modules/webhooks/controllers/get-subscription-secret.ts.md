---
source: src/modules/webhooks/controllers/get-subscription-secret.ts
source_sha256: 0540b0e8439f93f3cc8019feca7635e2d56f965af5eb8ce2eff5f8a632b42876
context_sha256: d4f6d3b7da7021c288b549ace4f67a367870748c8e172239f4cc9184b69abb3f
generated_at: 2026-12-29T06:38:49.155904+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/get-subscription-secret.ts

## Purpose
Express controller for `GET /webhooks/subscriptions/:id/secrets/:secretId`. It returns one living signing secret of a webhook subscription in plaintext. It is a thin HTTP adapter: it validates the subscription id, builds the caller context, and delegates to the service.

## Key elements
- `getWebhookSubscriptionSecret(request, response)`: the only export. It does the following:
  - Validates `:id` with `requireId`, using the not-found message `generic.error-item-gone`. If validation fails, it returns without doing anything else.
  - Builds the caller context with `tenantCallerContextOf(request)`.
  - Calls `readSecret(id, request.params.secretId, context)`.
  - Passes the result to `refused(response, result)`. If the result was refused, nothing more is sent. Otherwise it sends `result.data` through `successResponse`.
  - Routes any rejection through `catchAs(response, 'getWebhookSubscriptionSecret')`.

## Relationships
- `src/infrastructure/http/ids.ts`: `requireId` validates the subscription id.
- `src/infrastructure/http/request.ts`: `tenantCallerContextOf` derives the tenant caller context from the request.
- `src/infrastructure/http/response.ts`: `successResponse` writes the success payload.
- `src/infrastructure/http/controller.ts`: `refused` handles refused service results. `catchAs` handles errors, tagged with the handler name.
- `src/modules/webhooks/services/subscriptions.ts`: `readSecret` holds the business logic. The service returns 404 for an ended or unknown id and 403 for a filter the caller may not read.
- `src/modules/webhooks/secret-routes.ts`: registers this handler on the route. Per the doc comment, the route asks for the permission and a fresh sign-in with a code.

## Notes
- `:secretId` is not validated here. The doc comment says a ring entry's id is a UUID, so only the subscription's id is checked.
- The secret is returned in plaintext. Access control sits in the route (permission and fresh sign-in) and in the service (404/403 checks), not in this controller.
