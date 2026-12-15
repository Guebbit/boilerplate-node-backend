---
source: src/modules/webhooks/controllers/delete-subscription-secret.ts
source_sha256: 203693184f3b8dd00098f989d3812a2fbdc7407db33ffcf44a5d8a76f5fbfe0f
context_sha256: d2d7bea6724300f756731eb9a999340f34895217d7e779e1a40b635fc96fe1ec
generated_at: 2026-12-14T12:34:23.911092+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/delete-subscription-secret.ts

## Purpose
Express controller for `DELETE /webhooks/subscriptions/:id/secrets/:secretId`. It removes one entry from a webhook subscription's secret ring. This is the second half of a secret rotation, done once every consumer has switched to the new secret.

## Key elements
- `deleteWebhookSubscriptionSecret(request, response)` is the only export. It is the request handler.
  1. It validates `:id` with `requireId`, using the `generic.error-item-gone` not-found message. If the id is invalid, it returns early.
  2. It builds the caller context with `tenantCallerContextOf(request)`.
  3. It calls `webhooksService.removeSubscriptionSecret(id, request.params.secretId, context)`.
  4. If `refused(response, result)` handles the result, it stops. Otherwise it sends `noContentResponse` (204).
  5. Any rejection goes to `catchAs(response, 'deleteWebhookSubscriptionSecret')`.

## Relationships
- `src/infrastructure/http/ids.ts`: `requireId` validates the subscription id.
- `src/infrastructure/http/request.ts`: `tenantCallerContextOf` extracts the tenant and caller context.
- `src/infrastructure/http/response.ts`: `noContentResponse` sends the 204.
- `src/infrastructure/http/controller.ts`: `refused` writes error responses for refused service results. `catchAs` is the shared error handler.
- `src/modules/webhooks/services/index.ts`: exports `webhooksService`, which this controller calls to remove the secret.
- `src/modules/webhooks/routes.ts` is the neighbor that wires this handler to the route. The routes file is not shown here, so that wiring is inferred.

## Notes
- Documented outcomes:
  - 404 when the ring doesn't carry the secret id.
  - 422 when the removal would leave the ring empty, since a subscription with no secret can't sign a delivery.
  - 204 on success, with no body. The updated ring is available by reading the subscription.
- Only `:id` is validated with `requireId`. `secretId` is passed to the service as a raw string.
- Refusals are returned as service results, not thrown. `refused` handles them, and `catchAs` covers unexpected errors.
