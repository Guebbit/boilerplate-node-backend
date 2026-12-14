---
source: src/modules/notes/controllers/post-note.ts
generated_at: 2026-12-14T08:12:55.480393+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/post-note.ts

## Purpose
Express controller for `POST /notes`. It validates the request body, asks the note service to create a draft owned by the caller, and replies `201 Created` with a `Location` header. It is the "create controller" instance of the module-wide pattern described in `docs/understand/request-flow.md`.

## Key elements
- `createTrimmedBody` (module-private): `CreateNoteBody` (generated schema from `@api/schemas.zod`) extended so `title` and `body` are trimmed via `trimmedInto` before validation. A whitespace-only value therefore fails with the same field-level 422 as an empty one.
- `postNote` (exported): handler wrapped in `namedHandler('postNote', ...)`. Its flow:
  1. `readInput(request, { surface: 'create' })` reads the input, and `parseBody` validates it against `createTrimmedBody`. If validation fails (`undefined` is returned), the handler stops, since `parseBody` has already written the error to `response`.
  2. `noteService.create(body, callerContextOf(request))` creates the note.
  3. If `refused(response, result)` reports a refusal, the handler returns (the response has already been written).
  4. Otherwise it builds `location = /notes/<id>`, calls `answerAsResource(response, result.data, location)`, then `createdResponse(response, result.data, location)`.
  5. `.catch(catchAs(response, 'postNote'))` handles unexpected errors.

## Relationships
- `src/infrastructure/http/controller.ts`: provides `namedHandler`, `parseBody`, `refused` and `catchAs`, which handle handler naming, body parsing, refusal handling and error mapping.
- `src/infrastructure/http/request.ts`: provides `readInput` and `callerContextOf` for reading the input and building the caller context passed to the service.
- `src/infrastructure/http/response.ts`: provides `createdResponse`, which sends the 201 body and location.
- `src/infrastructure/http/preconditions.ts`: provides `answerAsResource`, which sets the new note's tag and resource location (the inline comment cites the HTTP semantics RFC, section 8.8.3).
- `src/infrastructure/http/schemas.ts`: provides `trimmedInto`, used to build the trimmed body schema.
- `src/modules/notes/services/index.ts`: provides `noteService`, whose `create` method does the actual work.
- `src/modules/notes/routes.ts`: the neighbor that wires this handler to `POST /notes`. The controller does not import it.

## Notes
- `answerAsResource` is called before `createdResponse`, so the tag and resource headers are set before the response is sent.
- Service outcomes are returned as `result` values, which `refused` checks. Only unexpected rejections reach the `.catch`.
- When validation fails the handler returns `Promise.resolve()`, so it always returns a promise.
