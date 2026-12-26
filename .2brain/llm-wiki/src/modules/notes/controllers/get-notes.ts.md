---
source: src/modules/notes/controllers/get-notes.ts
source_sha256: 399fd5137f1813c759a1f3e74ef8b6888f9253ed58c7496c34a867a03678debd
context_sha256: 337838c8b68d359ea2b976c913402e6375fde7b6edfee5979fdcc83ab4187c04
generated_at: 2026-12-25T00:23:16.937654+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/get-notes.ts

## Purpose
Controller for searching notes. A single search is exposed in two forms, `GET /notes` (query string) and `POST /notes/search` (JSON body). The file only wires things together. It builds a schema, then hands the request to the notes service through the shared search-controller factory.

## Key elements
- `searchNotesQuerySchema` (module-private): the generated `SearchNotesBody` schema, extended so `page` and `pageSize` use `pageSchema` and `pageSizeSchema`. This coerces them from strings, because the GET form sends them as query text rather than JSON numbers.
- `getNotes` (exported): the controller, created with `createSearchController`. It is configured with:
  - `entity: 'notes'`
  - `schema: searchNotesQuerySchema`
  - `runSearch`, which calls `noteService.search(parsed, callerContextOf(request))`.

## Relationships
- `src/infrastructure/surfaces/create-search-controller.ts`: provides `createSearchController`, which builds `getNotes` from the entity name, schema and `runSearch` callback.
- `src/infrastructure/http/schemas.ts`: supplies `pageSchema` and `pageSizeSchema` for the coerced pagination fields.
- `src/infrastructure/http/request.ts`: supplies `callerContextOf`, which derives the caller context from the request and passes it to the service.
- `src/modules/notes/services/index.ts`: supplies `noteService`, whose `search` method does the actual query.
- `src/modules/notes/routes.ts`: the routes module, which is the likely consumer of `getNotes` for the two endpoints. This is inferred from the neighbor relationship, because the file itself doesn't show it.

## Notes
- Scope depends on permissions. Callers see their own notes, and callers with `readAll:Note` see everyone's. The file's doc comment states this, but the enforcement happens in the service through the caller context, not here.
- The controller has no logic of its own. Decoding, validation and response shaping are left to the factory.
