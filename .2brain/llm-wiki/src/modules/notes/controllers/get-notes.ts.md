---
source: src/modules/notes/controllers/get-notes.ts
source_sha256: b561911b35a28290ca6c47470c5e06b4cd5af6ef2e5281e72f24c554923d1966
context_sha256: 337838c8b68d359ea2b976c913402e6375fde7b6edfee5979fdcc83ab4187c04
generated_at: 2026-12-14T11:58:13.832055+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/get-notes.ts

## Purpose
Controller for the notes search endpoints. A single handler serves both `GET /notes` (query-string form) and `POST /notes/search` (JSON body form). It is a thin wrapper that delegates to the shared search-controller factory and the notes service.

## Key elements
- **`searchNotesQuerySchema`** (module-private): the generated `SearchNotesBody` schema extended so `page` and `pageSize` use `pageSchema` and `pageSizeSchema`. This coerces them from strings, since GET query parameters arrive as text rather than JSON numbers.
- **`getNotes`** (exported): the controller, built with `createSearchController` using:
  - `entity: 'notes'`
  - `schema: searchNotesQuerySchema`
  - `runSearch`, which calls `noteService.search(parsed, callerContextOf(request))`.

  The source comment says it returns the caller's own notes, or everyone's with `display:Note`.

## Relationships
- `src/infrastructure/surfaces/create-search-controller.ts`: supplies `createSearchController`, which builds the handler from `entity`, `schema` and `runSearch`.
- `src/infrastructure/http/schemas.ts`: supplies `pageSchema` and `pageSizeSchema` for query-string coercion.
- `src/infrastructure/http/request.ts`: supplies `callerContextOf`, which derives the caller context from the request and passes it to the service.
- `src/modules/notes/services/index.ts`: exports `noteService`, whose `search` method does the work.
- `src/modules/notes/routes.ts`: the neighbor that wires `getNotes` to the routes. The route registration itself is not in this file.

## Notes
- The body schema `SearchNotesBody` is imported from `@api/schemas.zod`, which is generated. Change the search shape there, not here.
- The same schema validates both the GET query and the POST body, so the page fields are coerced on both routes.
