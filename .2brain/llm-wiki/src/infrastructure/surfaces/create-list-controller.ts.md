---
source: src/infrastructure/surfaces/create-list-controller.ts
source_sha256: 537a71ca2a5af776f55504558b593601820f89cf3cfbd0787fc044f39bbf7787
context_sha256: c08047484d6c15c3ee273996c150c341fa4620ed19711b9982c9a0da664714f0
generated_at: 2026-12-24T23:47:03.693206+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-list-controller.ts

## Purpose
A factory that builds the paged-list Express controller once for every module. The flow is: read the query string with `readInput(surface: 'list')`, validate it against the query schema, run the module's query, send the result, and map failures through `catchAs`. It is a sibling of `createSearchController` but is kept separate. A search reads the body first, so one controller can serve `GET /x` and `POST /x/search`. A list has no body to read.

## Key elements
- **`ListControllerSpec<TSchema, TResult>`** is the per-entity config:
  - `entity`: the plural, camel-cased entity name, e.g. `'inventoryLevels'`. It names the operation (`getInventoryLevels`) in logs, stack traces and the generated `docs/modules/` tables.
  - `schema`: the generated query schema. It is relaxed to accept query-string values (`page`/`pageSize` from `@infrastructure/http/schemas`, then `.partial()`), so absent values stay absent and `normalizePagination` owns the defaults.
  - `input?`: a `RequestInputDeclaration` without `surface`, for fields a query string can't type. The surface is fixed to `list`.
  - `runList(parsed, request)`: runs the module's query and returns the bare payload. `successResponse` sends it as the body as it is, so a service must not wrap it itself.
- **`createListController(spec)`** returns the Express handler. It works in these steps:
  1. It builds the operation name with `operationName('get', entity)`.
  2. It wraps the handler in `namedHandler(operation, ...)`.
  3. It calls `parseBody(schema, readInput(request, { ...input, surface: 'list' }), response)`. On failure `parseBody` has already sent a 422 and returned undefined, so the handler resolves early.
  4. It calls `runList` and sends the result with `successResponse`.
  5. It calls `.catch(catchAs(response, operation))`, which logs the failure under the operation name and responds 500.

## Relationships
- `@infrastructure/http/controller` supplies `catchAs`, `namedHandler`, `operationName` and `parseBody`.
- `@infrastructure/http/request` supplies `readInput` and the `RequestInputDeclaration` type.
- `@infrastructure/http/response` supplies `successResponse`.
- These module controllers presumably build their handlers with this factory: `get-api-keys`, `get-account-consultations`, `get-audit`, `get-observability-audit`, `get-personal-tokens`, `get-deliveries` and `get-subscriptions`.

## Notes
- The `get` prefix is hard-coded, so every list handler is named `get<Entity>`.
- `input` is spread before `surface: 'list'`, so the surface cannot be overridden.
- The handler returns `Promise.resolve()` on validation failure, so it always returns a promise.
- Query-string merge rules are documented in `docs/understand/request-input.md`.
