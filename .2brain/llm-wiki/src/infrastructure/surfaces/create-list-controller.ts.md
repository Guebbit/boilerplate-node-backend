---
source: src/infrastructure/surfaces/create-list-controller.ts
source_sha256: 537a71ca2a5af776f55504558b593601820f89cf3cfbd0787fc044f39bbf7787
context_sha256: 309a5839eb1f902daaf5c424033eb0f13a7d9b2839f52a774b6f16964e40221a
generated_at: 2026-12-14T08:06:06.463739+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-list-controller.ts

## Purpose
Provides `createListController`, a factory that builds the Express handler for a module's "list" endpoint. It implements the shared flow once: read query-string input, validate it against a schema, run the module's query, send the result, and map failures to a 500. It is kept separate from `createSearchController` because a search reads the request body first, while a list has no body to read.

## Key elements
- **`ListControllerSpec<TSchema, TResult>`**: the per-entity configuration:
  - `entity`: the plural, camel-cased entity name (e.g. `'inventoryLevels'`). It names the operation (`getInventoryLevels`) used in logs, stack traces and the generated `docs/modules/` tables.
  - `schema`: the Zod query schema. It is expected to be relaxed for query strings (`page`/`pageSize` added, then `.partial()`), so that absent values stay absent and `normalizePagination` can own the defaults.
  - `input?`: a `RequestInputDeclaration` minus `surface`, for fields a query string cannot type.
  - `runList(parsed, request)`: the module's own query. It returns the bare payload as a `Promise<TResult>`.
- **`createListController(spec)`**: returns an Express handler named for the operation. It does the following, in order:
  1. Builds the operation name with `operationName('get', entity)`.
  2. Reads input with `readInput(request, { ...input, surface: 'list' })`.
  3. Validates it with `parseBody(schema, …, response)`.
  4. Calls `runList`.
  5. Sends the result with `successResponse`.
  6. Handles errors with `catchAs(response, operation)`.

## Relationships
- `@infrastructure/http/request`: supplies `readInput` and the `RequestInputDeclaration` type. This file always sets `surface: 'list'`.
- `@infrastructure/http/controller`: supplies `operationName`, `namedHandler`, `parseBody` and `catchAs`. These handle naming, validation (a failure sends a 422 and returns `undefined`) and error logging with a 500 response.
- `@infrastructure/http/response`: supplies `successResponse`, which sends the result as the body.
- Sibling `createSearchController` (referenced in the docs, not imported): it shares the `runX` convention of returning a bare payload.

## Notes
- If validation fails, `parseBody` has already responded, so the handler returns `Promise.resolve()` early and never calls `runList`.
- `runList` must return the bare payload and must not pre-wrap it in a response envelope. `successResponse` sends it as-is, so wrapping would wrap it twice.
- Because `surface` is fixed to `'list'`, callers cannot override it through `input`.
