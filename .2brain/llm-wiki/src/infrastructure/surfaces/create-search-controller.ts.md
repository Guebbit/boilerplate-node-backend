---
source: src/infrastructure/surfaces/create-search-controller.ts
source_sha256: ec0ea671d5dca247ed5ed0aaf26287ca305e11ff1171b319ee24a271641f4a23
context_sha256: 0c253f0572d71bc903ea1d9e546ce8eb956cb38617f0b40386fc6d4df1b854b8
generated_at: 2026-12-29T05:24:11.218779+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-search-controller.ts

## Purpose
Provides the shared controller shape for every list-and-search module, where each module exposes `GET /x` and `POST /x/search` behind one controller. The pipeline is: read input from the `search` surface, merge in module-specific overlays, validate against the module's schema, run the search, send a success response, and catch failures. Only the extra query fields and the search itself differ per module.

## Key elements
- **`SearchControllerSpec<TSchema, TResult>`** is the interface describing what varies per entity:
  - `entity`: the plural entity name (e.g. `'notes'`). It names the operation (`getNotes`), so stack traces and the generated `docs/modules/` surface tables match the handler.
  - `schema`: the Zod schema the merged input is validated against.
  - `extendInput?`: an optional function `(input, request)` that returns only an overlay of fields to merge in before validation. It covers coercions or request-derived values, such as an admin check or a multi-value query param reduced to one value.
  - `runSearch(parsed, request)`: the module's own search, which returns a `Promise<TResult>`.
- **`mergedSearchInput(request, extendInput?)`** builds the pre-validation input:
  - It calls `readInput` with `surface: 'search'`, `stringArrays: ['id']`, `csvLists: ['sort']` and `numbers: ['page', 'pageSize']`.
  - It then spreads in the `extendInput` overlay, if one is given.
  - It is exported so the response cache can key on the same value the controller validates.
- **`createSearchController(spec)`** returns an express handler built with `namedHandler`. The handler runs these steps:
  1. It builds the merged input.
  2. It calls `parseBody`, which responds 422 and returns `undefined` on failure, so the handler returns early.
  3. It calls `runSearch`.
  4. On success it calls `successResponse`.
  5. On failure it calls `catchAs(response, operation)`, which logs under the operation name and then returns a 500.

## Relationships
- **`@infrastructure/http/controller`** supplies `operationName('get', entity)`, `namedHandler`, `parseBody` and `catchAs`.
- **`@infrastructure/http/request`** supplies `readInput`, which merges params, query and body according to the `search` surface rules.
- **`@infrastructure/http/response`** supplies `successResponse`.
- **`src/modules/notes/controllers/get-notes.ts`** is a consumer. The `notes` example in the spec docs corresponds to the `getNotes` operation name.
- **`tests/unit/infrastructure/surfaces/create-search-controller.test.ts`** is the unit test for this file.

## Notes
- `id` goes through `stringArrays`, not `ids`. `ids` collapses a repeated key to its first entry, which would silently turn `?id=a&id=b` into `?id=a` for a batch filter.
- `sort` is a CSV in a query and an array in a body. `csvLists` splits only the query's, so a CSV in a body is refused by the schema's enum rather than silently accepted.
- A body exists only on `POST …/search`. A GET's body is never parsed (`app/security.ts`), so `request.body` is `undefined` there. JSON body values are taken as sent, because `readInput` decodes only string transports.
- `extendInput` returns only the overlay, not the whole merged object. Overlay keys win over the `readInput` result.
