---
source: src/modules/notes/controllers/get-notes.ts
source_sha256: 2f0cb25c43a28f753944bda34568024693174bc675188f9e3799c0a6611f0f40
context_sha256: 337838c8b68d359ea2b976c913402e6375fde7b6edfee5979fdcc83ab4187c04
generated_at: 2026-12-29T06:30:36.732967+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/get-notes.ts

## Purpose
Controller for searching notes. A single search is exposed in two forms, `GET /notes` (query string) and `POST /notes/search` (DTO body). The file only wires things together. It builds a query schema, then hands decoding, the service call and response shaping to the shared search-controller factory.

## Key elements
- `searchNotesQuerySchema` (module-private): the generated `SearchNotesBody` schema from `@api/schemas.zod`, extended with the shared `pageSchema` and `pageSizeSchema` bounds for `page` and `pageSize`.
- `getNotes` (exported): the controller, created with `createSearchController`. It is configured with `entity: 'notes'`, the schema above, and a `runSearch` callback. The callback calls `noteService.search(parsed, callerContextOf(request))`.

## Relationships
- `src/infrastructure/surfaces/create-search-controller.ts`: provides `createSearchController`, which does the request decoding. Per the source comment, it also decodes the GET form's query text.
- `src/infrastructure/http/schemas.ts`: supplies `pageSchema` and `pageSizeSchema`.
- `src/infrastructure/http/request.ts`: supplies `callerContextOf`, which derives the caller context from the request and passes it to the service.
- `src/modules/notes/services/index.ts`: supplies `noteService`, whose `search` method runs the query.
- `src/modules/notes/routes.ts`: the neighbor in the dependency graph that wires the route. The controller file itself does not reference it.

## Notes
- Scope is decided in the service, not here. The doc comment says callers get their own notes, or everyone's with the `readAll:Note` permission. This file only passes the caller context.
- The same controller serves both the GET and POST forms. Only the schema and service call are defined here.
