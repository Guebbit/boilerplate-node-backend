---
source: src/modules/webhooks/controllers/get-events.ts
source_sha256: 293e76078a5b07ab638d4afdbcb2bb362632b37bdd1d124a445711538ff1e919
context_sha256: 2d2f7226a1656bf90286704a349065b5ff74955ed06d2e98284a2f6ba1086431
generated_at: 2026-12-14T12:34:53.484794+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/get-events.ts

## Purpose
Express controller for `GET /webhooks/events`, the public webhook event catalogue. It returns every event a subscription may filter on, and marks whether the calling tenant user may subscribe to each one.

## Key elements
- `listWebhookEvents(request, response)`: the only export. It gets the caller from the request with `tenantCallerContextOf(request).caller`. It passes that caller to `webhooksService.listWebhookEventCatalog(...)`. It sends the result with `successResponse` as `{ items: WebhookEventCatalogEntry[] }`.

## Relationships
- `src/infrastructure/http/request.ts`: provides `tenantCallerContextOf`, which extracts the tenant caller context from the Express request.
- `src/infrastructure/http/response.ts`: provides `successResponse`, which formats and sends the success payload.
- `src/modules/webhooks/services/index.ts`: provides `webhooksService`. Its `listWebhookEventCatalog` method builds the catalogue for the caller.
- `src/types/index.ts`: provides the `WebhookEventCatalogEntry` type, imported through the `@types` alias. It types the response items.
- `src/modules/webhooks/routes.ts`: the route module that wires this handler to `GET /webhooks/events`. The controller file doesn't show the wiring.

## Notes
- Per the doc comment, `actions.subscribe` on each entry is true when the event is `public` or the caller holds that event's read rule. The service computes this, not the controller.
- The controller has no logic of its own. It doesn't parse input, and it doesn't handle errors explicitly.
- It uses path aliases (`@infrastructure/...`, `@types`) for shared modules and a relative import (`../services`) for the module's own service.
