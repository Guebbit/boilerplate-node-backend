---
source: src/infrastructure/surfaces/create-search-controller.ts
source_sha256: 3276234f3ea6536a80f6493b2efafc48c4f6f8267ca4a087603b9344598067d1
context_sha256: 0c253f0572d71bc903ea1d9e546ce8eb956cb38617f0b40386fc6d4df1b854b8
generated_at: 2026-12-14T08:06:32.065395+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-search-controller.ts

## Purpose
Provides the shared controller shape for list-and-search modules that expose both `GET /x` and `POST /x/search` behind a single handler. It fixes the pipeline (read input, merge module-specific fields, validate, search, respond, catch errors) so each module supplies only its schema, an optional input overlay, and its search function.

## Key elements
- **`SearchControllerSpec<TSchema, TResult>`**: the per-entity config:
  - `entity`: plural name, e.g. `'notes'`. It is used to build the operation name (`getNotes`), so stack traces, the request log line and the generated `docs/modules/` tables match the handler.
  - `schema`: the Zod schema that the merged input is validated against.
  - `extendInput?(input, request)`: returns only an overlay of fields (coercions or request-derived values) that is merged over `readInput`'s result.
  - `runSearch(parsed, request)`: the module's own async search.
- **`mergedSearchInput(request, extendInput?)`**: builds the pre-validation input.
  - It calls `readInput` with `surface: 'search'`, `stringArrays: ['id']` and `csvLists: ['sort']`.
  - It then spreads the `extendInput` overlay on top, if one is given.
  - It is exported so a response cache can key on the same value the controller validates.
- **`createSearchController(spec)`**: returns an express handler wrapped with `namedHandler`, named via `operationName('get', entity)`.
  - Flow: `mergedSearchInput` → `parseBody(schema, merged, response)`. If that returns a falsy value, the handler returns without calling `runSearch`. Otherwise it runs `runSearch`, then `successResponse`, with `.catch(catchAs(response, operation))`.

## Relationships
- **`src/infrastructure/http/request.ts`**: supplies `readInput`, which merges params, query and body according to the `search` surface rules.
- **`src/infrastructure/http/controller.ts`**: supplies `namedHandler`, `operationName`, `parseBody` (which 422s and returns `undefined` on failure) and `catchAs` (which logs under the operation name, then 500s).
- **`src/infrastructure/http/response.ts`**: supplies `successResponse`, which writes the result.
- **`src/modules/notes/controllers/get-notes.ts`**: a module-level consumer of this factory. It is listed as a graph neighbor, and the `'notes'` → `getNotes` example matches it.
- **`tests/unit/infrastructure/surfaces/create-search-controller.test.ts`**: the unit tests for this file.

## Notes
- **`id` is an array filter.** It goes through `stringArrays`, not `ids`, because `ids` collapses a repeated key to its first entry. That is right for update/delete but would turn `?id=a&id=b` into `?id=a` in a search.
- **`sort` is split only for query strings.** `csvLists` splits the query CSV only. A CSV string in a POST body is left as-is and rejected by the schema's enum.
- **A GET request has no parsed body.** `request.body` is `undefined` on GET (the body is never parsed, per `src/app/security.ts`). Only `POST …/search` carries one.
- **`extendInput` returns only the overlay.** It must not return the whole merged object.
- **Use `mergedSearchInput` for cache keys.** Any key built another way could disagree with the controller about which question a request asks.
