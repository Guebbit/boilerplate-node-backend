---
source: src/modules/notes/controllers/post-note-event.ts
source_sha256: a524265e4b7e9a6da85592b8ca4c306ec142216efdee5155206281c45cdc5f8d
context_sha256: dff2b8d3b833b133322ffa431221530fba5cf296736c5d152b86470cfa2f0bf5
generated_at: 2026-12-14T08:12:43.166459+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/post-note-event.ts

## Purpose
Defines the three note lifecycle action controllers: `POST /notes/:id/publish`, `/archive` and `/unarchive`. The controllers are thin. Each one validates the id, calls the matching `noteService` function, and sends the response. The rules about which transitions are allowed live in the service. The three endpoints differ only in which service function they call, so one factory builds all of them.

## Key elements
- `EventDoor` (type): the signature of a service function behind one door. It takes `(id, context: CallerContext)` and returns the same promise type as `noteService.publishById`.
- `eventHandler(operation, door)` (internal factory): wraps the handler in `namedHandler(operation, ...)`. The handler does the following:
  1. Reads the id with `requireId`, using the `notes.not-found` error key. If there is no valid id, it returns early.
  2. Calls `door(id, callerContextOf(request))`.
  3. If `refused(response, result)` reports a refusal, it stops.
  4. Otherwise it calls `answerAsResource(response, result.data, '/notes/<id>')`, then `successResponse(response, result.data, 200)`.
  5. Any rejection goes to `catchAs(response, operation)`.
- `postNotePublish`: publishes a draft via `noteService.publishById`.
- `postNoteArchive`: archives a draft or published note via `noteService.archiveById`.
- `postNoteUnarchive`: returns an archived note to draft via `noteService.unarchiveById`.

Each doc comment says the caller must be allowed to edit the note. That check is not in this file.

## Relationships
- `src/modules/notes/services/index.ts` (`noteService`): supplies `publishById`, `archiveById` and `unarchiveById`. These apply the lifecycle rules.
- `src/infrastructure/http/controller.ts`: provides `namedHandler`, `catchAs` and `refused`.
- `src/infrastructure/http/ids.ts`: `requireId` validates the `:id` param and sends the not-found response when it is missing.
- `src/infrastructure/http/request.ts`: `callerContextOf` builds the `CallerContext` passed to the service.
- `src/infrastructure/http/response.ts`: `successResponse` sends the 200 body.
- `src/infrastructure/http/preconditions.ts`: `answerAsResource` sets the resource headers.
- `src/types/index.ts` and `src/types/auth-context.ts`: the `CallerContext` type is imported from `@types`.
- `src/modules/notes/routes.ts`: the three exports are the handlers mounted on the publish, archive and unarchive routes. The routes file itself is not shown here.

## Notes
- Each handler is registered under its own name (`postNotePublish`, `postNoteArchive`, `postNoteUnarchive`), and that name is used in logs and metrics.
- A response is sent on every path. The handler body returns early for a missing id or a refused result, and the `.catch` handles errors.
- The `answerAsResource` call is annotated with RFC 9110 §8.8.3. It sets the note's new tag and the resource it belongs to.
- The module header says to delete this file if the module has no action doors. It points to `docs/understand/request-flow.md#what-each-layer-does`.
