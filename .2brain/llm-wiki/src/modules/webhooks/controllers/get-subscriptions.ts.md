---
source: src/modules/webhooks/controllers/get-subscriptions.ts
source_sha256: 621d0a16d17c2f80f0f7edefebfd55d02dfcf7f1d327c06bc4404df6de0427f4
context_sha256: 630931876a31bccaaeb71b8fb1c619335be91fd9d85ed817643de98b3ddcc158
generated_at: 2026-12-14T12:35:03.427344+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/get-subscriptions.ts

## Purpose
Controller for `GET /webhooks/subscriptions`. It returns the calling tenant's webhook subscriptions, newest first unless `sort` says otherwise. It never returns a secret. It's a thin declarative wrapper around the shared list-controller factory.

## Key elements
- `listWebhookSubscriptions`: the exported controller, built with `createListController` using `entity: 'webhookSubscriptions'`.
  - `schema`: `ListWebhookSubscriptionsQueryParams` (from `@api/schemas.zod`), extended so `page` and `pageSize` use the infra `pageSchema`/`pageSizeSchema`, then made `.partial()`. A missing `page` or `pageSize` stays absent so `normalizePagination` can apply its defaults.
  - `input`: `{ booleans: ['enabled', 'autoDisabled'], csvLists: ['sort'] }`. `readInput` decodes `enabled` and `autoDisabled` as booleans and splits `sort` on commas.
  - `runList`: calls `webhooksService.listSubscriptions(tenantCallerContextOf(request), parsed)` and returns `Promise<WebhookSubscriptionsResponse>`.

## Relationships
- `src/infrastructure/surfaces/create-list-controller.ts`: supplies `createListController`, which builds the controller from the config above.
- `src/infrastructure/http/schemas.ts`: provides `pageSchema` and `pageSizeSchema`, which replace the generated pagination fields.
- `src/infrastructure/http/request.ts`: provides `tenantCallerContextOf`, which derives the tenant caller context from the request.
- `src/modules/webhooks/services/index.ts`: provides `webhooksService`, whose `listSubscriptions` does the actual listing.
- `src/types/index.ts`: provides the `WebhookSubscriptionsResponse` type (imported as `@types`).
- `src/modules/webhooks/routes.ts`: the neighboring routes file, presumably where this controller is wired to the route.

## Notes
- The query schema comes from the generated API schemas (`@api/schemas.zod`). Only the pagination fields are overridden.
- Boolean and CSV parsing happens through the `input` options, not in the schema.
