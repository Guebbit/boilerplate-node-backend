---
source: src/infrastructure/surfaces/create-search-controller.ts
source_sha256: 3276234f3ea6536a80f6493b2efafc48c4f6f8267ca4a087603b9344598067d1
context_sha256: e96ff58c3fd31c67f2d215dccf720aa9eaae1b45b9f4d784215e87c3b12c621d
generated_at: 2026-12-14T11:01:43.338595+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/surfaces/create-search-controller.ts

## Purpose
Provides the shared controller shape for list-and-search modules that expose both `GET /x` and `POST /x/search` through a single handler. Each module supplies only what differs (entity name, schema, optional input overlay, and the search itself). The pipeline is: read input → overlay → validate → search → respond → catch errors.

## Key elements
- **`SearchControllerSpec<TSchema, TResult>`**: the per-module config interface.
  - `entity`: plural name, e.g. `'notes'`. Used to build the operation name (`getNotes`).
  - `schema`: the Zod schema the merged input is validated against.
  - `extendInput?(input, request)`: returns an overlay of fields (coercions, request-derived values) that is spread over the `readInput` result. It returns only the overlay, not the whole object.
  - `runSearch(parsed, request)`: the module's own search. Returns a `Promise<TResult>`.
- **`mergedSearchInput(request, extendInput?)`**: builds the pre-validation input.
  - Calls `readInput` with `surface: 'search'`, `stringArrays: ['id']` and `csvLists: ['sort']`.
  - Spreads the module's `extendInput` overlay on top, if there is one.
- **`createSearchController(spec)`**: returns an Express handler wrapped with `namedHandler`, named via `operationName('get', entity)`.
  - Runs `mergedSearchInput`, then `parseBody(schema, merged, response)`. If that returns a falsy value, the handler returns early (`parseBody` has already sent the 422).
  - Runs `runSearch`, sends the result with `successResponse`, and routes failures to `catchAs(response, operation)`.

## Relationships
- `@infrastructure/http/request`: provides `readInput`, which merges params, query and body according to the `search` surface rules.
- `@infrastructure/http/response`: provides `successResponse`, which sends the result.
- `@infrastructure/http/controller`: provides `operationName`, `namedHandler`, `parseBody` and `catchAs`, which handle naming, validation and error handling.
- `src/modules/notes/controllers/get-notes.ts` and `src/modules/users/controllers/get-users.ts`: consume `createSearchController` to build their handlers.
- `tests/unit/infrastructure/surfaces/create-search-controller.test.ts`: unit tests for this file.

## Notes
- `mergedSearchInput` is exported so a response cache can key on exactly the value the controller validates. Building the key any other way could disagree with the controller about which question a request asks.
- `id` goes through `stringArrays` rather than `ids`. `ids` keeps only the first value of a repeated key, which would silently turn `?id=a&id=b` into `?id=a`.
- `csvLists: ['sort']` splits only the query-string `sort`. A CSV `sort` in a POST body is rejected by the schema's enum instead of being accepted.
- A GET request's body is never parsed (`src/app/security.ts`), so `request.body` is `undefined` there. Only `POST …/search` carries a body.
- The operation name appears in stack traces, the request log line and the generated `docs/modules/` surface tables. The name is always `get<Entity>`, even for the POST search route.
