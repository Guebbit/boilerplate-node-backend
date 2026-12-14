---
source: src/modules/notes/controllers/get-notes.ts
source_sha256: b561911b35a28290ca6c47470c5e06b4cd5af6ef2e5281e72f24c554923d1966
context_sha256: 337838c8b68d359ea2b976c913402e6375fde7b6edfee5979fdcc83ab4187c04
generated_at: 2026-12-14T08:12:29.238912+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/get-notes.ts

## Purpose
Controller for the notes search endpoints: `GET /notes` and `POST /notes/search`. It is thin wiring that decodes the request, calls the notes service, and shapes the response. Both endpoints are the same search, written in query-string and JSON-body (DTO) forms, and both are built on the shared search-controller factory.

## Key elements
- `searchNotesQuerySchema` (module-private): the generated `SearchNotesBody` schema from `@api/schemas.zod`, extended so `page` and `pageSize` use `pageSchema` and `pageSizeSchema`. These coerce string values, because the GET form sends them as query text rather than JSON numbers.
- `getNotes` (exported): the controller, created with `createSearchController`. It is configured with:
  - `entity: 'notes'`
  - `schema: searchNotesQuerySchema`
  - `runSearch`, which calls `noteService.search(parsed, callerContextOf(request))`.

## Relationships
- `src/infrastructure/surfaces/create-search-controller.ts`: provides the `createSearchController` factory that builds `getNotes`. The factory takes the `entity`, `schema` and `runSearch` options.
- `src/infrastructure/http/schemas.ts`: supplies `pageSchema` and `pageSizeSchema` for the string-to-number coercion.
- `src/infrastructure/http/request.ts`: supplies `callerContextOf`, which turns the request into the caller context passed to the service.
- `src/modules/notes/services/index.ts`: supplies `noteService`, whose `search` method does the actual work.
- `src/modules/notes/routes.ts`: the routes file that wires the exported `getNotes` to the HTTP paths.

## Notes
- The doc comment says a search returns the caller's own notes, or everyone's with `display:Note`. This file doesn't implement that behavior, so it must live in the service or the factory.
- One controller and one schema serve both the GET and POST forms. Only the page parameters get special coercion handling.
