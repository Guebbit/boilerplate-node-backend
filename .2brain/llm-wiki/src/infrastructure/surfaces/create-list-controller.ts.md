---
source: src/infrastructure/surfaces/create-list-controller.ts
source_sha256: a160de1ce86ac809706e14ce6da2fcbdfa58f834afdf2c4223e68ac287fa6f51
context_sha256: 562d3a692c587d3bbe7b16be19d00468189034b3f2e1a72d406a48ab6f15c922
generated_at: 2026-12-29T05:24:03.447939+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-list-controller.ts

## Purpose
Provides `createListController`, a factory that builds the Express handler for a paged-list endpoint. The flow is fixed: read the query input, validate it against a schema, run the module's query, send the result, and log and 500 on failure. It is a sibling of `createSearchController`. It stays separate because a search reads the body first, while a list has no body to read.

## Key elements
- **`ListControllerSpec<TSchema, TResult>`** is the per-entity configuration:
  - `entity` is the plural camel-cased name, such as `'inventoryLevels'`. It names the operation (`getInventoryLevels`).
  - `schema` is the generated query schema. It has `page`/`pageSize` added and is then made `.partial()`, so absent values stay absent and `normalizePagination` owns the defaults.
  - `input?` is a `RequestInputDeclaration` without `surface`, for fields a query string cannot type.
  - `runList(parsed, request)` runs the module's query and returns the bare payload. It must not pre-wrap the result, because `successResponse` sends it as the body as it is.
- **`createListController(spec)`** returns a handler named for the operation via `namedHandler`. The handler:
  1. Calls `readInput` with `surface: 'list'`. It always adds `page` and `pageSize` to `numbers`, plus any caller-supplied `numbers`.
  2. Validates the result with `parseBody`. On failure `parseBody` has already sent a 422, and the handler resolves with nothing.
  3. Calls `runList`, then `successResponse(response, result)`.
  4. On rejection, calls `catchAs(response, operation)`, which logs the failure under the operation name and answers 500.

## Relationships
- `@infrastructure/http/controller` supplies `operationName`, `namedHandler`, `parseBody` and `catchAs`.
- `@infrastructure/http/request` supplies `readInput` and the `RequestInputDeclaration` type.
- `@infrastructure/http/response` supplies `successResponse`.
- `tests/unit/infrastructure/surfaces/create-list-controller.test.ts` is the unit test for this factory.
- `createSearchController` is referenced as the sibling whose `runSearch` convention `runList` follows. It is not imported here.

## Notes
- The caller's `numbers` are appended to `page`/`pageSize`, never replacing them. A caller's `input` cannot override `surface`, which is always `'list'`.
- The operation name feeds stack traces, the request log line and the generated tables in `docs/modules/`.
- Input merging rules are documented in `docs/understand/request-input.md`.
