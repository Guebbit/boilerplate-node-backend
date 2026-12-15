---
source: src/modules/webhooks/controllers/delete-subscription.ts
source_sha256: f363202e47451e99ce43780073d4f4483b9bf0d9a790bde08fafa95571fb770b
context_sha256: dc9f124bcce0adb3c5cc868400aa9e355ef93b1277797fbf4dad496fad9dd370
generated_at: 2026-12-14T12:34:33.011547+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/delete-subscription.ts

## Purpose
Express controller for `DELETE /webhooks/subscriptions/:id`. It permanently removes a webhook subscription. It is written by hand instead of using `createDeleteController`, because that factory targets the soft/hard delete triplet and this module only has a permanent delete.

## Key elements
- `deleteWebhookSubscription(request, response)` is the only export, and it is the route handler.
  - It validates the `:id` param with `requireId`. A malformed id gets the `generic.error-item-gone` not-found response, before any database call.
  - It calls `webhooksService.removeSubscription(id, tenantCallerContextOf(request))`, wrapped in `withIfMatch`.
  - If `refused(response, result)` reports that a response was already sent, it returns. Otherwise it sends a no-content response (`noContentResponse`).
  - Rejections are handled by `catchAs(response, 'deleteWebhookSubscription')`.

## Relationships
- `src/modules/webhooks/services/index.ts`: supplies `webhooksService`, whose `removeSubscription` method does the deletion.
- `src/modules/webhooks/routes.ts`: this handler is the one that serves the delete route.
- `src/infrastructure/http/ids.ts`: `requireId` validates the id.
- `src/infrastructure/http/preconditions.ts`: `withIfMatch` applies `If-Match` precondition checking around the service call.
- `src/infrastructure/http/request.ts`: `tenantCallerContextOf` builds the tenant/caller context passed to the service.
- `src/infrastructure/http/response.ts`: `noContentResponse` sends the success response.
- `src/infrastructure/http/controller.ts`: `refused` and `catchAs` handle refusal results and errors.

## Notes
- The delete is permanent, but the subscription's delivery log is left in place.
- A stale `If-Match` tag gives a 412, because the resource is `x-versioned`.
- The handler returns early without a value when the id is invalid. It doesn't throw.
