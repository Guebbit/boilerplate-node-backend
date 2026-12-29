---
source: src/modules/notes/controllers/get-notes.ts
source_sha256: 2f0cb25c43a28f753944bda34568024693174bc675188f9e3799c0a6611f0f40
context_sha256: 337838c8b68d359ea2b976c913402e6375fde7b6edfee5979fdcc83ab4187c04
generated_at: 2026-12-29T05:26:18.468716+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/get-notes.ts

## Purpose
Controller for searching notes. A single search is exposed under two spellings: `GET /notes` (query form) and `POST /notes/search` (DTO body form). The file is thin wiring: it extends the generated body schema with shared paging bounds and hands the search to the shared search-controller factory, which does the request decoding.

## Key elements
- `searchNotesQuerySchema` (module-private): `SearchNotesBody` (generated, from `@api/schemas.zod`) extended with `page` (`pageSchema`) and `pageSize` (`pageSizeSchema`). The factory also decodes the GET form's query text against it.
- `getNotes` (exported): the controller, built with `createSearchController`. It is configured with:
  - `entity: 'notes'`
  - `schema: searchNotesQuerySchema`
  - `runSearch`, which calls `noteService.search(parsed, callerContextOf(request))`

## Relationships
- `src/infrastructure/surfaces/create-search-controller.ts`: supplies the factory that produces `getNotes`. The factory handles request decoding and response shaping. This file only supplies the entity name, schema and search callback.
- `src/infrastructure/http/schemas.ts`: provides `pageSchema` and `pageSizeSchema`, the shared pagination bounds.
- `src/infrastructure/http/request.ts`: provides `callerContextOf`, which turns the request into the caller context passed to the service.
- `src/modules/notes/services/index.ts`: provides `noteService`, whose `search` does the actual work.
- `src/modules/notes/routes.ts`: the neighboring routes module. The file itself doesn't show how the routes use `getNotes`, but the doc comment says it serves both `GET /notes` and `POST /notes/search`.

## Notes
- Per the doc comment, the search returns the caller's own notes, or everyone's notes if the caller has `readAll:Note`. The permission logic is not in this file. It sits behind `noteService.search` and the caller context.
- Because the schema derives from the generated `SearchNotesBody`, search fields follow the API schema. Only paging bounds are added here.
