---
source: src/modules/notes/controllers/delete-note.ts
source_sha256: 9ab0364ad369b390990e4fc898d53966c848436ca6c453acd9d24de2ef325e9d
context_sha256: fb38a3976491cc8a89102a67f8cc8571b85b164241b1f23e9ef5e4a51a9e3e29
generated_at: 2026-12-14T11:58:03.670005+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/delete-note.ts

## Purpose
Express controller for `DELETE /notes/:id`. It permanently removes a note. It is hand-written because the shared delete factory serves the soft/hard delete triplet, and the notes module has no soft-delete tier.

## Key elements
- `deleteNote(request, response)`: the exported handler. It returns a Promise.
  - Validates the id with `requireId`, using the `notes.not-found` error key. If the id is invalid, `requireId` has already answered the response, so the handler resolves early.
  - Calls `noteService.removeById(id, callerContextOf(request))` inside `withIfMatch`.
  - If `refused(response, result)` reports a refusal, the handler stops. Otherwise it sends `noContentResponse` (204).
  - Rejections go to `catchAs(response, 'deleteNote')`.

## Relationships
- `@infrastructure/http/ids`: `requireId` parses and validates the `:id` param.
- `@infrastructure/http/preconditions`: `withIfMatch` fences the delete with the request's `If-Match` header.
- `@infrastructure/http/request`: `callerContextOf` builds the caller context passed to the service.
- `@infrastructure/http/response`: `noContentResponse` sends the success response.
- `@infrastructure/http/controller`: `refused` maps a service refusal onto the response. `catchAs` is the error handler.
- `../services` (`noteService`): `removeById` does the actual deletion and the permission check.
- `src/modules/notes/routes.ts`: the neighbor that wires this handler to `DELETE /notes/:id`. That wiring is inferred from the route named in the docs, not shown in this file.

## Notes
- A malformed id, an unknown id, and a note the caller may not delete all answer 404.
- A stale `If-Match` tag answers 412, because the resource is `x-versioned`.
- The handler is not `async`. It returns `Promise.resolve()` when the id is invalid.
