---
source: src/modules/webhooks/controllers/get-deliveries.ts
source_sha256: ae98725d5d044cbabf4ea67efe9dd7eae376595d8c964a4c98f4ffe3e08a2978
context_sha256: 630931876a31bccaaeb71b8fb1c619335be91fd9d85ed817643de98b3ddcc158
generated_at: 2026-12-14T12:34:43.325585+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/controllers/get-deliveries.ts

## Purpose
Controller for `GET /webhooks/deliveries`. It returns the calling tenant's webhook delivery log, newest first. The log can optionally be filtered by subscription and/or status.

## Key elements
- `listWebhookDeliveries`: the exported controller, built with `createListController`.
  - `entity: 'webhookDeliveries'` names the list entity.
  - `schema` is the query-param schema. It starts from the generated `ListWebhookDeliveriesQueryParams`, replaces `page` and `pageSize` with the infra `pageSchema` and `pageSizeSchema`, and then calls `.partial()`.
  - `runList(parsed, request)` calls `webhooksService.listDeliveries(tenantCallerContextOf(request), parsed)`. It returns a `Promise<WebhookDeliveriesResponse>`.

## Relationships
- `src/infrastructure/surfaces/create-list-controller.ts`: supplies the `createListController` factory that this file configures.
- `src/infrastructure/http/schemas.ts`: provides `pageSchema` and `pageSizeSchema`, which override the generated pagination fields.
- `src/infrastructure/http/request.ts`: provides `tenantCallerContextOf`, which derives the tenant caller context from the request.
- `src/modules/webhooks/services/index.ts` (`webhooksService`): `listDeliveries` does the actual work.
- `src/types/index.ts`: provides the `WebhookDeliveriesResponse` return type.
- `src/modules/webhooks/routes.ts`: the route module that wires this controller to the endpoint. This is inferred from the graph, and the file itself does not show it.

## Notes
- `status` is restricted to the generated wire enum. An unrecognised value gets a 422 instead of silently matching every row, the same as `outcome` in `audit-logs`.
- `page` and `pageSize` are swapped for the infra schemas so that an absent value stays absent. `normalizePagination` then applies the defaults.
- `.partial()` makes every query param optional.
- The base query schema `ListWebhookDeliveriesQueryParams` comes from the generated `@api/schemas.zod` module.
