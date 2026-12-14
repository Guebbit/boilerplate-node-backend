---
source: src/modules/notes/controllers/delete-note.ts
source_sha256: 9ab0364ad369b390990e4fc898d53966c848436ca6c453acd9d24de2ef325e9d
context_sha256: fb38a3976491cc8a89102a67f8cc8571b85b164241b1f23e9ef5e4a51a9e3e29
generated_at: 2026-12-14T08:12:19.850949+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/delete-note.ts

## Purpose
Hand-written Express controller for `DELETE /notes/:id`. It permanently removes a note. The shared delete factory only serves the soft/hard delete triplet, and the notes module has no soft-delete tier, so this controller is written by hand.

## Key elements
- `deleteNote(request, response)`: the only export. It does the following:
  - Validates the `:id` param with `requireId`, using the `notes.not-found` error key. A malformed id answers 404.
  - Calls `noteService.removeById(id, callerContextOf(request))`, wrapped in `withIfMatch`.
  - On success, sends a 204 through `noContentResponse`.
  - Passes any rejection to `catchAs(response, 'deleteNote')`.

## Relationships
- `src/infrastructure/http/ids.ts`: `requireId` parses and validates the id. When the id is invalid it writes the 404 itself, and the controller returns early.
- `src/infrastructure/http/preconditions.ts`: `withIfMatch` applies the `If-Match` fence around the delete. A stale tag answers 412, because the resource is `x-versioned`.
- `src/infrastructure/http/request.ts`: `callerContextOf` builds the caller context that is passed to the service.
- `src/infrastructure/http/controller.ts`: `refused` writes the response when the service result is a refusal. `catchAs` is the error handler.
- `src/infrastructure/http/response.ts`: `noContentResponse` sends the 204.
- `src/modules/notes/services/index.ts`: supplies `noteService`, whose `removeById` is called to perform the delete.
- `src/modules/notes/routes.ts`: the file's header names `DELETE /notes/:id` as the route this handler serves, but the routes file itself is not shown.

## Notes
- A malformed id, an unknown id and a note the caller may not delete all answer 404.
- If `requireId` fails, the handler returns `Promise.resolve()`. The handler therefore always returns a promise.
- Rejections are caught in the controller through `catchAs`, so the handler does not rely on a surrounding error middleware.
