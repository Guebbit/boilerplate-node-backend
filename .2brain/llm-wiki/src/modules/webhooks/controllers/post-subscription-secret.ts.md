---
source: src/modules/webhooks/controllers/post-subscription-secret.ts
source_sha256: c0949ae58e29fecceead6bdb8ce93455fccff055defe805409a49627d19727c1
context_sha256: aaeab0c4137b8ceb2a98e80f0c6c464a116d5542e75de704f74ba26d30afd602
generated_at: 2026-12-29T06:38:56.063391+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/post-subscription-secret.ts

## Purpose
Express controller for `POST /webhooks/subscriptions/:id/secrets`. It mints a new secret for an existing webhook subscription and returns the subscription view together with the new secret's plaintext. The old secret stays active until it is removed through `DELETE .../secrets/:secretId`.

## Key elements
- `createWebhookSubscriptionSecret(request, response)` is the only export. It does the following:
  1. Reads the subscription id with `requireId`. If the id is missing or invalid, it answers with the `generic.error-item-gone` not-found message and returns.
  2. Builds the tenant and caller context with `tenantCallerContextOf`.
  3. Calls `webhooksService.createSubscriptionSecret(id, context)`.
  4. Stops if `refused(response, result)` reports a refusal.
  5. Builds the public view with `viewSubscription(result.data.subscription, context.caller)`.
  6. Calls `answerAsResource` with that view and `/webhooks/subscriptions/${id}`. This sets the subscription's new tag and its resource location, per RFC 9110 §8.8.3.
  7. Sends `successResponse<WebhookSubscriptionCreated>` with the view plus `newSecret: result.data.newSecret`.
  8. Passes any rejection to `catchAs(response, 'createWebhookSubscriptionSecret')`.

## Relationships
- `infrastructure/http/controller` provides `catchAs` (error handling) and `refused` (service-refusal short-circuit).
- `infrastructure/http/ids` provides `requireId` for validating the `:id` param.
- `infrastructure/http/request` provides `tenantCallerContextOf`, which builds the context passed to the service.
- `infrastructure/http/preconditions` provides `answerAsResource` for the tag and resource location headers.
- `infrastructure/http/response` provides `successResponse`.
- `../services` exposes `webhooksService`, which performs the secret creation.
- `../services/actions` provides `viewSubscription`, which shapes the subscription for the caller.
- `@types` supplies the `WebhookSubscriptionCreated` response type.
- `webhooks/routes.ts` is where the route is presumably wired up to this handler. That wiring is not visible in this file.

## Notes
- The response contains the secret in plaintext as `newSecret`.
- The handler returns early without a value in the not-found and refused cases. The response is already written by `requireId` or `refused` in those cases.
- Rotation is two-step. Creating a secret does not revoke the existing one.
