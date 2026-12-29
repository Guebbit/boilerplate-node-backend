---
source: src/infrastructure/surfaces/create-search-controller.ts
source_sha256: ec0ea671d5dca247ed5ed0aaf26287ca305e11ff1171b319ee24a271641f4a23
context_sha256: e96ff58c3fd31c67f2d215dccf720aa9eaae1b45b9f4d784215e87c3b12c621d
generated_at: 2026-12-29T06:13:00.787118+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-search-controller.ts

## Purpose
Provides the shared controller shape for list-and-search modules, where each module exposes `GET /x` and `POST /x/search` behind a single handler. The pipeline is: read the input, optionally overlay module-specific fields, validate against the module's schema, run the search, and send a success response. Only the extra query fields and the search itself differ per module.

## Key elements
- **`SearchControllerSpec<TSchema, TResult>`**: interface describing what varies per entity.
  - `entity`: plural entity name (e.g. `'notes'`), used to name the operation.
  - `schema`: the Zod schema the merged input is validated against.
  - `extendInput?`: optional `(input, request) => overlay`. It returns only the fields to overlay, not the whole merged object. It is meant for coercions or request-derived values a plain field list can't express.
  - `runSearch`: `(parsed, request) => Promise<TResult>`, the module's own search.
- **`mergedSearchInput(request, extendInput?)`**: builds the pre-validation input.
  - It calls `readInput` with `surface: 'search'`, `stringArrays: ['id']`, `csvLists: ['sort']` and `numbers: ['page', 'pageSize']`.
  - It then spreads in the `extendInput` overlay, if one is given.
  - It is exported so a response cache can key on exactly the value the controller validates.
- **`createSearchController(spec)`**: returns an express handler named via `namedHandler`.
  - The operation name comes from `operationName('get', entity)`, e.g. `getProducts`.
  - Flow: `mergedSearchInput` → `parseBody(schema, merged, response)` → `runSearch` → `successResponse` → `.catch(catchAs(response, operation))`.
  - If `parseBody` returns a falsy value, the handler returns early. `parseBody` has already sent a 422.

## Relationships
- `@infrastructure/http/controller`: supplies `operationName`, `namedHandler`, `parseBody` and `catchAs`.
- `@infrastructure/http/request`: supplies `readInput`, which merges params, query and body for the `search` surface.
- `@infrastructure/http/response`: supplies `successResponse`.
- `src/modules/notes/controllers/get-notes.ts` and `src/modules/users/controllers/get-users.ts` are the per-module consumers of this factory.
- `tests/unit/infrastructure/surfaces/create-search-controller.test.ts` covers this file.

## Notes
- `id` goes through `stringArrays`, not `ids`. `ids` collapses a repeated key to its first entry, so `?id=a&id=b` would silently become `?id=a`.
- `csvLists: ['sort']` splits only a query-string CSV. A CSV in a JSON body is not split, so the schema's enum rejects it.
- A body exists only on `POST …/search`. A GET's body is never parsed, so `request.body` is `undefined` there. JSON body values are taken as sent, because `readInput` decodes only string transports.
- The operation name is also what appears in stack traces, the request log line and the generated `docs/modules/` surface tables.
- On a `runSearch` failure, `catchAs` logs under the operation name and responds with a 500.
