---
source: src/modules/webhooks/controllers/get-delivery.ts
source_sha256: 92a570110b515a76ee4d292e12d79558fa5603933d003e8e4f1b43d27e0321aa
context_sha256: 41282c652a4957b0dd42eed65a06307d529edf8989245c932e8dbef57729fea0
generated_at: 2026-12-14T12:34:48.592425+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/get-delivery.ts

## Purpose
Express controller for `GET /webhooks/deliveries/:id`. It returns a single webhook delivery from the calling tenant's delivery log.

## Key elements
- **`getWebhookDelivery(request, response)`**: the exported handler.
  - It validates the `:id` param with `requireId`, passing `notFound: 'generic.error-item-gone'`. If validation fails, it returns early because `requireId` has already written the response.
  - It calls `webhooksService.getDelivery(id, tenantCallerContextOf(request))`.
  - If `refused(response, result)` reports a refusal, it stops. Otherwise it sends `successResponse<WebhookDelivery>(response, result.data)`.
  - Rejections go to `catchAs(response, 'getWebhookDelivery')`.

## Relationships
- **`@infrastructure/http/ids` (`requireId`)**: parses and validates the path id and sends the not-found reply on a bad id.
- **`@infrastructure/http/request` (`tenantCallerContextOf`)**: builds the tenant caller context from the request, which scopes the lookup to the tenant.
- **`@infrastructure/http/controller` (`refused`, `catchAs`)**: handles refused service results and maps thrown errors to responses.
- **`@infrastructure/http/response` (`successResponse`)**: formats the success payload.
- **`../services` (`webhooksService`)**: supplies `getDelivery`, which does the lookup.
- **`@types` (`WebhookDelivery`)**: the response data type.
- **`src/modules/webhooks/routes.ts`**: wires this handler to the route.

## Notes
- Per the doc comment, a missing delivery, a malformed id and another tenant's delivery all return 404. A caller can't tell whether an id exists for a different tenant.
- The handler returns `undefined` on early exits and doesn't throw. Responses are written through the helpers.
