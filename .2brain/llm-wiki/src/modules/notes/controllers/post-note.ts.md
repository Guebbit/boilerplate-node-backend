---
source: src/modules/notes/controllers/post-note.ts
source_sha256: 1b76f8937f3fd985cd0fa0e89adf7e67d600721e7c8fb98478f67a8b30a36ff1
context_sha256: ae0b97a2fe67f4376dc89e38daa3b4b4444216591baaa1f8c6fc6ee00307932d
generated_at: 2026-12-14T11:58:33.972998+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/post-note.ts

## Purpose
Controller for `POST /notes`. It validates the request body, calls the note service to create a draft owned by the caller, and replies `201 Created` with a `Location` header. It follows the standard create-controller pattern used across modules.

## Key elements
- `createTrimmedBody` (module-private): `CreateNoteBody` from `@api/schemas.zod`, extended so `title` and `body` pass through `trimmedInto` first. A whitespace-only value therefore fails with the same field-level 422 as an empty one.
- `postNote` (exported): a handler wrapped with `namedHandler('postNote', ...)`. Its flow:
  1. `parseBody` validates `readInput(request, { surface: 'create' })` against `createTrimmedBody`. If the result is `undefined`, the handler stops and resolves without calling the service. `parseBody` is passed `response`, so it presumably writes the validation error itself.
  2. `noteService.create(body, callerContextOf(request))` creates the note.
  3. `refused(response, result)` handles a refused result. If it returns true, the handler returns and sends nothing further.
  4. On success, the `location` is `/notes/${result.data.id}`. `answerAsResource` is called with the new note and that location (the comment cites RFC 9110 §8.8.3 and says the note's real tag and its resource are set), and then `createdResponse` sends the 201.
  5. `.catch(catchAs(response, 'postNote'))` handles any thrown or rejected error.

## Relationships
- `src/infrastructure/http/controller.ts`: provides `namedHandler`, `parseBody`, `refused` and `catchAs`.
- `src/infrastructure/http/request.ts`: provides `readInput` (called with the `create` surface) and `callerContextOf`.
- `src/infrastructure/http/response.ts`: provides `createdResponse`, which sends the 201 body and `Location`.
- `src/infrastructure/http/preconditions.ts`: provides `answerAsResource`, which sets the resource's tag and location on the response.
- `src/infrastructure/http/schemas.ts`: provides `trimmedInto`, used to trim the string fields.
- `src/modules/notes/services/index.ts`: provides `noteService`, whose `create` method does the actual creation.
- `src/modules/notes/routes.ts`: linked to this file in the dependency graph. This file's content does not show how it is wired.

## Notes
- `answerAsResource` runs before `createdResponse`, so the response headers are set before the 201 is sent.
- The location is built as a literal `/notes/<id>` string in this file.
