---
source: src/modules/webhooks/controllers/post-subscription.ts
source_sha256: 00bfd3588badfb1222cb52b3feb064d1d20c2ecb28556df1695b0ae3a0470c64
context_sha256: 48afe8f6d926819050fa30cfdc22040db8d33b5cd86641eac542a4212d7a3475
generated_at: 2026-12-29T06:39:09.089040+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/post-subscription.ts

## Purpose
Express controller for `POST /webhooks/subscriptions`. It validates the request body, creates a webhook subscription through the webhooks service, and returns a `201 Created` response. The response includes the subscription's first secret.

## Key elements
- **`createWebhookSubscription(request, response)`**: the only export, an Express handler. Its flow:
  1. Parses `request.body` with the generated `CreateWebhookSubscriptionBody` schema via `parseBody`. If parsing fails, it returns without doing more. Presumably `parseBody` has already written the error response.
  2. Builds the caller context with `tenantCallerContextOf(request)`.
  3. Calls `webhooksService.createSubscription(body, context)`.
  4. If `refused(response, result)` is true, it stops. Otherwise it turns `result.data.subscription` into a caller-appropriate view with `viewSubscription(..., context.caller)`.
  5. Builds the location `/webhooks/subscriptions/{id}`. It calls `answerAsResource` to attach the new subscription's tag, then sends `createdResponse<WebhookSubscriptionCreated>` with `{ ...subscription, secret: result.data.secret }` and that location.
  6. Any rejection goes to `catchAs(response, 'createWebhookSubscription')`.

## Relationships
- `@infrastructure/http/controller`: supplies `parseBody`, `refused` and `catchAs`, which handle validation, service refusals and error mapping.
- `@infrastructure/http/request`: `tenantCallerContextOf` extracts the tenant and caller context from the request.
- `@infrastructure/http/response`: `createdResponse` sends the 201 with a location.
- `@infrastructure/http/preconditions`: `answerAsResource` sets the resource's tag and location on the response (RFC 9110 §8.8.3).
- `../services` (`webhooksService`): performs the actual subscription creation.
- `../services/actions`: `viewSubscription` shapes the subscription for the caller.
- `@types`: provides `CreateWebhookSubscriptionRequest` and `WebhookSubscriptionCreated`.
- `src/modules/webhooks/routes.ts`: presumably mounts this handler on the route. The route wiring isn't visible in this file.

## Notes
- `url` must be `https://`. The generated schema enforces this through its `pattern` in `openapi.yaml`. Per the code comment, the URL is validated again on every delivery against the resolved IP, because DNS can change after creation. See `docs/understand/defences/ssrf.md#making-the-server-fetch`.
- The secret appears only in the creation response. It is added to the body after the resource tag is computed from the subscription view, so the tag doesn't cover it.
- The handler returns the promise chain, or `undefined` on the early validation exit. It never throws directly.
