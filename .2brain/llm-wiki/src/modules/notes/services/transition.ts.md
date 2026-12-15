---
source: src/modules/notes/services/transition.ts
source_sha256: 0c392ff83e92d5691f56ca15705f8995dafa442996db13bf1b475dad38a934a7
context_sha256: 99f0589063468c00982e25596818b301471b67f2c1b1c4e78f8f783ede985506
generated_at: 2026-12-14T12:04:09.820464+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/transition.ts

## Purpose
Implements the note lifecycle "action doors": separate service functions for moving a note between `draft`, `published` and `archived`. Each door checks legality with the domain, writes conditionally on the status that was read (so of two racing requests one wins and the other gets a 409), and runs side effects only for the winner. Moving into `published` stamps `publishedAt` the first time, announces `note.published` through the outbox, and emits an analytics event.

## Key elements
- `publishById(id, context)`: applies the `publish` event (draft to published).
- `archiveById(id, context)`: applies `archive` (draft or published to archived).
- `unarchiveById(id, context)`: applies `unarchive` (archived back to draft).
- `applyEvent` (private): shared flow used by all three doors.
  1. Loads the note with `noteRepository.findScoped`, filtered by `accessibleFilterFor(caller, 'Note', 'update')`. If none is found, it returns 404.
  2. Checks `canApply(event, status)`. If the event is not allowed, it returns 409.
  3. Calls `writeMove`. If that returns `null`, it returns 409.
  4. Records a `NOTE_STATUS_CHANGED` audit entry (`event`, `from`, `to`).
  5. Returns 200 with `presentForCaller(saved, context)`.
- `writeMove` (private): builds `{ status, publishedAt }`, using `shouldStampPublishedAt` to decide whether to stamp a new date.
  - For a non-published target it calls `noteRepository.moveFrom(id, note.status, fields)`.
  - For `published` it wraps `moveFrom` in `announceInTransaction`, so the `NOTE_PUBLISHED` outbox row (`noteId`, `userId`, `title`) is written in the same transaction as the move. After the write succeeds it calls `analysePublished`.
- `analysePublished` (private): emits the `NOTE_PUBLISHED` analytics event with `note_id`.
- `REFUSALS` / `notAllowed` (private): map each event to its 409 error code and i18n message key (`NOTE_NOT_PUBLISHABLE`, `NOTE_NOT_ARCHIVABLE`, `NOTE_NOT_UNARCHIVABLE`). The response details include the current `status`.
- `TransitionResult` (private type): `ResponseSuccess<Note> | ResponseReject`.

## Relationships
- `../domain` supplies the lifecycle rules (`canApply`, `statusAfter`, `isPublished`, `shouldStampPublishedAt`, and the `NoteEvent` type).
- `../repository` supplies `findScoped` and the conditional `moveFrom`. `../model` supplies the `NoteDocument` type.
- `@kernel/access/query` (`accessibleFilterFor`) scopes the lookup to notes the caller may update.
- `@kernel/outbox` (`announceInTransaction`) and `../events` (`NOTE_PUBLISHED`) handle the transactional announcement.
- `../analytics` and `@infrastructure/observability/analytics` supply the publish analytics event.
- `../audit` and `@infrastructure/observability/audit` (`recordAudit`) supply the status-change audit record.
- `@infrastructure/http/response` builds the success and reject responses.
- `@infrastructure/i18n` (`t`) translates the refusal and not-found messages.
- `./present` (`presentForCaller`) shapes the returned note.
- `src/modules/notes/services/index.ts` is a graph neighbor, but this file shows no direct interaction with it.

## Notes
- Visibility is checked before legality, so a note the caller can't edit gives 404 rather than 409. This stops strangers from learning anything about it.
- There is no `If-Match` header. Concurrency is handled by the status-conditional write, and both refusal points (illegal event, lost race) return the same 409 through `notAllowed`.
- The analytics event and the audit record fire only after a successful write. Only the outbox announcement is transactional.
- The file's header marks it as a template-style example. It can be deleted if a module has no lifecycle beyond create, edit and delete. It points to `docs/understand/outbox.md#using-it`.
