---
source: src/modules/webhooks/controllers/get-subscription.ts
source_sha256: 1807f8c3ce42a66b679e7d6e44a705ffb0b1c42a904c4cad86200a782e405665
context_sha256: f9b4f5eff73b0f9924794a121c019165c7f7f4460dc9ee95bb80625ce2c3a942
generated_at: 2026-12-14T12:34:58.178751+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/get-subscription.ts

## Purpose
Controller for `GET /webhooks/subscriptions/:id`. It returns one webhook subscription belonging to the calling tenant, including the caller's `actions`. A missing subscription and a subscription owned by another tenant both produce a 404.

## Key elements
- `getWebhookSubscription`: the exported controller, built with `createItemController`. Its configuration:
  - `entity: 'webhookSubscription'`
  - `notFoundKey: 'generic.error-item-gone'`, the message key used for the 404 response
  - `fetch(id, request)`, which calls `webhooksService.getSubscription(id, tenantCallerContextOf(request))`

## Relationships
- `src/infrastructure/surfaces/create-item-controller.ts`: supplies `createItemController`, the factory that builds the controller from `entity`, `notFoundKey` and `fetch`.
- `src/infrastructure/http/request.ts`: supplies `tenantCallerContextOf`, which derives the tenant caller context from the request. It is passed to the service for tenant scoping.
- `src/modules/webhooks/services/index.ts`: supplies `webhooksService`, whose `getSubscription` does the lookup.
- `src/modules/webhooks/routes.ts`: the route module for webhooks. It is the expected place where this controller is wired to the endpoint, although the file itself does not show this.

## Notes
- The controller has no handler logic of its own. Fetching, tenant scoping and the 404 mapping are delegated to the service and the factory.
- The "another tenant's id answers 404" behavior is stated in the doc comment. It relies on the tenant caller context passed to the service.
