---
source: src/modules/webhooks/controllers/update-subscription.ts
source_sha256: 381f9138269149ac3dcd871d232f51be8b3c085b0e84db0162dc741b7aba42cd
context_sha256: bdf59b3c75df64af85cd566487d5103c9b59251799e6a7cf4e816b4edb8a938e
generated_at: 2026-12-14T12:35:56.185974+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/update-subscription.ts

## Purpose
Defines the HTTP controllers for updating a webhook subscription: `PUT /webhooks/subscriptions/:id` (replace) and `PATCH /webhooks/subscriptions/:id` (merge). Both are produced by the shared `createUpdateController` factory. The file exists so that both verbs share one tenant-scoped call into the webhooks service.

## Key elements
- `replaceWebhookSubscription`: the `PUT` handler. It validates the body against `ReplaceWebhookSubscriptionBody`.
- `updateWebhookSubscription`: the `PATCH` handler. It validates the body against `UpdateWebhookSubscriptionBody`.
- Both are destructured from a single `createUpdateController({...})` call, configured with:
  - `versioned: true`
  - `entity: 'webhookSubscription'`
  - `notFoundKey: 'generic.error-item-gone'`
  - `update`: calls `webhooksService.updateSubscription(id, changes, tenantCallerContextOf(request))`.
  - `present`: formats the result with `viewSubscription(subscription, tenantCallerContextOf(request).caller)`.

## Relationships
- `src/infrastructure/surfaces/create-update-controller.ts`: supplies the factory that produces both handlers.
- `src/infrastructure/http/request.ts`: provides `tenantCallerContextOf`. It derives the tenant and caller context from the request, and both `update` and `present` use it.
- `src/modules/webhooks/services/index.ts`: exports `webhooksService`, whose `updateSubscription` does the actual update.
- `src/modules/webhooks/services/actions.ts`: provides `viewSubscription`, which builds the response representation.
- `src/modules/webhooks/routes.ts`: presumably where these handlers are wired to the `PUT` and `PATCH` routes. This file doesn't show that wiring.

## Notes
- Neither verb changes the secret ring or the subscription's enabled state. Those have their own action routes (rotate, remove a secret, enable, disable), each with its own controller.
- Request schemas (`ReplaceWebhookSubscriptionBody`, `UpdateWebhookSubscriptionBody`) come from `@api/schemas.zod`.
