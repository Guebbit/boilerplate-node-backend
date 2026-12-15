---
source: src/modules/webhooks/controllers/post-delivery-replay.ts
source_sha256: 54290055c8fb6d5521baaa413eda026d82f42b135910617718d407dfb4f3eb7d
context_sha256: 41282c652a4957b0dd42eed65a06307d529edf8989245c932e8dbef57729fea0
generated_at: 2026-12-14T12:35:08.837930+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/post-delivery-replay.ts

## Purpose
Express controller for `POST /webhooks/deliveries/:id/replay`, a support action. It re-sends a webhook delivery synchronously, using the subscription's current URL and secret ring (not the values from the original attempt). Documented in `docs/modules/webhooks.md#managing-it`.

## Key elements
- `replayWebhookDelivery(request, response)` is the only export. It does the following:
  - Validates the `:id` param with `requireId`. A malformed id gets the `generic.error-item-gone` not-found message, and the database is never queried.
  - Calls `webhooksService.replayDelivery(id, tenantCallerContextOf(request))`.
  - If `refused(response, result)` reports a refusal, it stops and returns nothing further.
  - Otherwise it responds with `successResponse<WebhookDelivery>(response, result.data)`.
  - Any rejection is handled by `catchAs(response, 'replayWebhookDelivery')`.

## Relationships
- `src/infrastructure/http/ids.ts`: supplies `requireId`.
- `src/infrastructure/http/request.ts`: supplies `tenantCallerContextOf`, which builds the tenant caller context passed to the service.
- `src/infrastructure/http/response.ts`: supplies `successResponse`.
- `src/infrastructure/http/controller.ts`: supplies `refused` and `catchAs`, the shared refusal and error handling.
- `src/modules/webhooks/services/index.ts`: supplies `webhooksService`, whose `replayDelivery` does the replay.
- `src/types/index.ts`: supplies the `WebhookDelivery` type for the response payload.
- `src/modules/webhooks/routes.ts`: this is the neighbor that wires the controller to the route. The controller file itself doesn't show this.

## Notes
- The replay is synchronous: the HTTP response follows the replay attempt.
- The handler returns `undefined` early when the id is invalid. `requireId` has already written the response by then.
