---
source: src/infrastructure/surfaces/create-list-controller.ts
source_sha256: 537a71ca2a5af776f55504558b593601820f89cf3cfbd0787fc044f39bbf7787
context_sha256: b93097c4539707afe8f64287bef4ba8d1341954d25b6b128985cc24d0f5f65b5
generated_at: 2026-12-14T10:57:55.681527+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-list-controller.ts

## Purpose
A factory that builds the express handler for a paged-list endpoint once, so each module only supplies what differs per entity. The flow is: `readInput` on the `list` surface, validate against the query schema, run the module's service, send the result, and route failures through `catchAs`. It is a sibling of `createSearchController`, kept separate because a search reads the body first, while a list has no body to read.

## Key elements
- **`ListControllerSpec<TSchema, TResult>`**: the per-entity configuration.
  - `entity`: plural camel-case name, such as `'inventoryLevels'`. It names the operation (`getInventoryLevels`) for logs, stack traces and the generated tables in `docs/modules/`.
  - `schema`: the generated query schema, relaxed for query strings. `page` and `pageSize` are added from `@infrastructure/http/schemas`, then `.partial()` is applied so absent values stay absent for `normalizePagination` to default.
  - `input`: optional `RequestInputDeclaration` for fields a query string can't type. The `surface` key is omitted because it is always `list`.
  - `runList(parsed, request)`: the module's own query. It returns the bare payload, not a pre-wrapped response.
- **`createListController(spec)`**: returns an express handler named for the entity. The handler does the following:
  1. Derives `operation = operationName('get', entity)`.
  2. Calls `readInput(request, { ...input, surface: 'list' })`.
  3. Calls `parseBody(schema, …, response)`. On failure it responds 422 and returns `undefined`, so the handler resolves early.
  4. Calls `runList`, then `successResponse(response, result)`.
  5. Attaches `.catch(catchAs(response, operation))`, which logs under `operation` and returns a 500.
  6. Wraps the whole handler with `namedHandler`.

## Relationships
- `src/infrastructure/http/controller.ts` supplies `operationName`, `namedHandler`, `parseBody` and `catchAs`.
- `src/infrastructure/http/request.ts` supplies `readInput` and the `RequestInputDeclaration` type.
- `src/infrastructure/http/response.ts` supplies `successResponse`, which sends the result as the body.
- These module controllers appear to be the consumers (not shown in this file): `get-api-keys`, `get-account-consultations`, `get-audit`, `get-observability-audit`, `get-deliveries` and `get-subscriptions`.
- `createSearchController` is the sibling factory. Its `runSearch` follows the same bare-payload convention.

## Notes
- `runList` must return the bare payload. `successResponse` sends it as-is, so pre-wrapping would wrap it twice.
- The schema should be `.partial()` over `page`/`pageSize` so pagination defaults stay with `normalizePagination`.
- `parseBody` writes the 422 itself, so the handler returns `Promise.resolve()` without calling the service.
- Input-merging rules for the `list` surface are documented in `docs/understand/request-input.md`.
