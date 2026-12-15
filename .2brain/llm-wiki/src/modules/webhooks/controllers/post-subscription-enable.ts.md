---
source: src/modules/webhooks/controllers/post-subscription-enable.ts
source_sha256: b2a48e12ff38491ab958fafab7c53c5a11157d9838e37c6a2e54f4dbe9de6a26
context_sha256: aaeab0c4137b8ceb2a98e80f0c6c464a116d5542e75de704f74ba26d30afd602
generated_at: 2026-12-14T12:35:30.976128+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/post-subscription-enable.ts

## Purpose
Express controller for `POST /webhooks/subscriptions/:id/enable`. It turns a webhook subscription back on, from either kind of "off" state, and returns the updated subscription. The route answers 409 when the subscription is already enabled.

## Key elements
- `enableWebhookSubscription(request, response)` is the only export. It handles the flow below.
  1. Validate the `:id` param with `requireId`. If the id is invalid, the response uses the `generic.error-item-gone` not-found message and the handler stops.
  2. Build the tenant/caller context with `tenantCallerContextOf(request)`.
  3. Call `webhooksService.enableSubscription(id, context)`.
  4. If `refused(response, result)` is true, stop. A refusal has already been written to the response.
  5. Otherwise, turn `result.data` into a caller-facing view with `viewSubscription(result.data, context.caller)`.
  6. Call `answerAsResource` with the view and `/webhooks/subscriptions/${id}`. This sets the new tag and the resource location (RFC 9110 §8.8.3).
  7. Send the view with `successResponse<WebhookSubscription>`.
  8. Unexpected errors go through `catchAs(response, 'enableWebhookSubscription')`.

## Relationships
- `src/infrastructure/http/ids.ts` supplies `requireId`.
- `src/infrastructure/http/request.ts` supplies `tenantCallerContextOf`.
- `src/infrastructure/http/controller.ts` supplies `refused`, which handles service refusals, and `catchAs`, which handles errors.
- `src/infrastructure/http/preconditions.ts` supplies `answerAsResource`.
- `src/infrastructure/http/response.ts` supplies `successResponse`.
- `src/modules/webhooks/services/index.ts` exports `webhooksService`, whose `enableSubscription` does the actual work.
- `src/modules/webhooks/services/actions.ts` supplies `viewSubscription`.
- `@types` (`src/types/index.ts`) supplies the `WebhookSubscription` type.
- `src/modules/webhooks/routes.ts` is the neighbor that mounts this handler on the route. The handler file itself doesn't reference it.

## Notes
- The handler is not `async`. It returns the promise chain, or `undefined` when id validation fails.
- The 409 for an already-enabled subscription comes from the service result, and the controller doesn't set it directly. The controller only forwards refusals via `refused`.
