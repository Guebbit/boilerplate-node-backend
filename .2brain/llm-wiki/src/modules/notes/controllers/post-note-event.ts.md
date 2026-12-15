---
source: src/modules/notes/controllers/post-note-event.ts
source_sha256: a524265e4b7e9a6da85592b8ca4c306ec142216efdee5155206281c45cdc5f8d
context_sha256: dff2b8d3b833b133322ffa431221530fba5cf296736c5d152b86470cfa2f0bf5
generated_at: 2026-12-14T11:58:21.637410+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/post-note-event.ts

## Purpose
Defines the three lifecycle "action door" controllers for notes: `POST /notes/:id/publish`, `/archive` and `/unarchive`. The controllers are deliberately thin. They validate the id, call the matching service function and send the response. The business rules live in the note service. The three differ only in which service function they call, so one factory builds all of them.

## Key elements
- `EventDoor` (type): the signature of a service function behind one door. It takes `(id, context: CallerContext)` and returns the same promise type as `noteService.publishById`.
- `eventHandler(operation, door)` (internal factory): wraps the shared flow in `namedHandler(operation, ...)`, so each handler keeps its own name for logs and metrics. The flow is:
  1. `requireId` validates the `:id` param, with `notFound: 'notes.not-found'`. If it returns nothing, the handler stops, because the response has already been handled.
  2. It calls `door(id, callerContextOf(request))`.
  3. `refused(response, result)` handles a refused result and returns early.
  4. On success it calls `answerAsResource(response, result.data, '/notes/${id}')`, which sets the note's new tag and the resource location (the comment cites RFC 9110 §8.8.3). Then it sends `successResponse(response, result.data, 200)`.
  5. A rejected promise goes to `.catch(catchAs(response, operation))`.
- `postNotePublish`: wraps `noteService.publishById`. Publishes a draft the caller may edit.
- `postNoteArchive`: wraps `noteService.archiveById`. Archives a draft or published note the caller may edit.
- `postNoteUnarchive`: wraps `noteService.unarchiveById`. Returns an archived note to draft.

## Relationships
- `src/infrastructure/http/controller.ts` supplies `namedHandler`, `refused` and `catchAs`, which handle handler naming, refusal responses and error responses.
- `src/infrastructure/http/ids.ts` supplies `requireId`, which validates the route id.
- `src/infrastructure/http/request.ts` supplies `callerContextOf`, which builds the `CallerContext` passed to the service.
- `src/infrastructure/http/preconditions.ts` supplies `answerAsResource`, which sets the resource headers on the response.
- `src/infrastructure/http/response.ts` supplies `successResponse`, which formats the success body.
- `src/modules/notes/services/index.ts` exports `noteService`, whose `publishById`, `archiveById` and `unarchiveById` carry the actual rules.
- `src/types/auth-context.ts` and `src/types/index.ts`: `CallerContext` is imported from `@types`, which resolves through the types barrel.
- `src/modules/notes/routes.ts` is the neighbor that wires these three exports to their routes. It is the likely consumer, but this file doesn't show it.

## Notes
- A success always returns HTTP 200 with the note data. It does not return 204 or 201.
- The module header says to delete the file if the module has no action doors. It points to `docs/understand/request-flow.md#what-each-layer-does` for the layering rationale.
