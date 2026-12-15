---
source: src/modules/webhooks/controllers/post-subscription-disable.ts
source_sha256: 65ebe3521f3108a2f1e5e37da3a6afbd602bcb26cf129743fbc9d58716a8893a
context_sha256: aaeab0c4137b8ceb2a98e80f0c6c464a116d5542e75de704f74ba26d30afd602
generated_at: 2026-12-14T12:35:19.941109+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/post-subscription-disable.ts

## Purpose
Express controller for `POST /webhooks/subscriptions/:id/disable`. It pauses a webhook subscription by hand and returns the updated subscription. Its doc comment says it responds 409 when the subscription is already paused.

## Key elements
- `disableWebhookSubscription(request, response)`: the only export. It does the following:
  1. Validates the `:id` param with `requireId`. If the id is invalid, it uses the `generic.error-item-gone` not-found message and returns early.
  2. Builds the tenant/caller context with `tenantCallerContextOf(request)`.
  3. Calls `webhooksService.disableSubscription(id, context)`.
  4. If `refused(response, result)` reports a refusal, it stops. The response is handled there.
  5. Otherwise it maps `result.data` through `viewSubscription(data, context.caller)`.
  6. It calls `answerAsResource` with the path `/webhooks/subscriptions/${id}`.
  7. It sends the view with `successResponse<WebhookSubscription>`.
  8. Any thrown error goes to `catchAs(response, 'disableWebhookSubscription')`.

## Relationships
- `src/infrastructure/http/ids.ts` supplies `requireId`.
- `src/infrastructure/http/request.ts` supplies `tenantCallerContextOf`.
- `src/infrastructure/http/controller.ts` supplies `refused`, which handles service refusals, and `catchAs`, which handles errors.
- `src/infrastructure/http/preconditions.ts` supplies `answerAsResource`.
- `src/infrastructure/http/response.ts` supplies `successResponse`.
- `src/modules/webhooks/services/index.ts` supplies `webhooksService`, which holds the disable logic.
- `src/modules/webhooks/services/actions.ts` supplies `viewSubscription`, which shapes the subscription for the caller.
- `src/types/index.ts` (imported as `@types`) supplies the `WebhookSubscription` type.
- `src/modules/webhooks/routes.ts` is a graph neighbor. The route name implies it is where this handler is mounted, but the file content doesn't show that.

## Notes
- The handler is not `async`. It returns a promise chain, and it returns `undefined` when the id is invalid.
- A comment in the code says `answerAsResource` sets the subscription's new tag and the resource it belongs to (RFC 9110 §8.8.3). This happens before the success body is sent.
- The 409 for an already-paused subscription is not produced in this file. It presumably comes from the service result through `refused`.
