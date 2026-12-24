---
source: src/modules/notes/controllers/get-notes.ts
source_sha256: 399fd5137f1813c759a1f3e74ef8b6888f9253ed58c7496c34a867a03678debd
context_sha256: 337838c8b68d359ea2b976c913402e6375fde7b6edfee5979fdcc83ab4187c04
generated_at: 2026-12-24T04:26:23.977718+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/get-notes.ts

## Purpose
Controller for searching notes. A single search handles both `GET /notes` (query-string form) and `POST /notes/search` (JSON body form). It is a thin wrapper that wires the notes search schema and the notes service into the shared search-controller factory.

## Key elements
- `searchNotesQuerySchema` (module-private): the generated `SearchNotesBody` schema from `@api/schemas.zod`, extended so `page` and `pageSize` use `pageSchema` and `pageSizeSchema`. The GET form sends these as query text rather than JSON numbers, so they must be coerced.
- `getNotes` (exported): the controller, built with `createSearchController`. It is configured with:
  - `entity: 'notes'`
  - `schema: searchNotesQuerySchema`
  - `runSearch`, which calls `noteService.search(parsed, callerContextOf(request))`.

## Relationships
- `src/infrastructure/surfaces/create-search-controller.ts`: provides `createSearchController`, which this file calls to build `getNotes`.
- `src/infrastructure/http/schemas.ts`: provides `pageSchema` and `pageSizeSchema` for the coerced pagination fields.
- `src/infrastructure/http/request.ts`: provides `callerContextOf`, which derives the caller context from the request and passes it to the service.
- `src/modules/notes/services/index.ts`: provides `noteService`, whose `search` method does the actual work.
- `src/modules/notes/routes.ts`: the routes module that wires `getNotes` to the two endpoints, so it is the consumer of this controller.

## Notes
- By its doc comment, the search returns the caller's own notes, or everyone's notes if the caller has the `readAll:Note` permission. That check is not in this file, so it is presumably enforced in the service via the caller context.
- The controller contains no business logic. Request decoding and response shaping come from the factory, and the search itself comes from the service.
