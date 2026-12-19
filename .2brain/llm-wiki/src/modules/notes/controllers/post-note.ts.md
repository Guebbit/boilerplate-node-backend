---
source: src/modules/notes/controllers/post-note.ts
source_sha256: 1b76f8937f3fd985cd0fa0e89adf7e67d600721e7c8fb98478f67a8b30a36ff1
context_sha256: ae0b97a2fe67f4376dc89e38daa3b4b4444216591baaa1f8c6fc6ee00307932d
generated_at: 2026-12-19T04:40:51.389518+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/post-note.ts

## Purpose
Controller for `POST /notes`. It validates the request body, calls the note service to create a draft owned by the caller, and replies `201 Created` with a `Location` header. It follows the standard create-controller pattern used across modules.

## Key elements
- `createTrimmedBody` (module-private): the generated `CreateNoteBody` schema, extended so `title` and `body` are trimmed (via `trimmedInto`) before validation. A whitespace-only value therefore fails with the same field-level 422 as an empty one.
- `postNote` (exported): an Express handler wrapped in `namedHandler('postNote', ...)`. Its flow:
  1. `parseBody` validates `readInput(request, { surface: 'create' })` against `createTrimmedBody`. If it returns `undefined`, the handler stops and resolves without calling the service.
  2. `noteService.create(body, callerContextOf(request))` creates the note.
  3. If `refused(response, result)` is true, the handler returns, since the refusal response has already been handled.
  4. Otherwise it builds `location = /notes/<id>`, calls `answerAsResource` to set the new note's tag and resource headers, then calls `createdResponse` to send the 201.
  5. Rejections go to `catchAs(response, 'postNote')`.

## Relationships
- `src/infrastructure/http/controller.ts`: provides `namedHandler`, `parseBody`, `refused` and `catchAs`, which handle handler naming, validation, refusal and error handling.
- `src/infrastructure/http/request.ts`: `readInput` and `callerContextOf` extract the input and the caller context from the request.
- `src/infrastructure/http/response.ts`: `createdResponse` sends the 201 with the `Location` header.
- `src/infrastructure/http/preconditions.ts`: `answerAsResource` applies the note's tag and the resource location to the response.
- `src/infrastructure/http/schemas.ts`: `trimmedInto` supplies the trimming schema wrapper.
- `src/modules/notes/services/index.ts`: supplies `noteService`, whose `create` holds the business logic.
- `src/modules/notes/routes.ts`: presumably mounts `postNote` on `POST /notes`. The mounting isn't visible in this file.

## Notes
- Both the validation-failure and refused-result paths return without throwing. Only unexpected rejections reach `catchAs`.
- `answerAsResource` runs before `createdResponse`, so the headers are set before the response is sent.
