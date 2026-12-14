---
source: src/modules/notes/services/transition.ts
source_sha256: 0c392ff83e92d5691f56ca15705f8995dafa442996db13bf1b475dad38a934a7
context_sha256: 99f0589063468c00982e25596818b301471b67f2c1b1c4e78f8f783ede985506
generated_at: 2026-12-14T08:17:27.580528+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/transition.ts

## Purpose
Implements the note lifecycle "doors": separate service functions that move a note between `draft`, `published` and `archived`. Each door checks the move against the domain, writes it with a conditional update so only one of two racing requests wins, and performs side effects (audit, outbox announcement, analytics) only for the winner.

## Key elements
- `publishById(id, context)`: applies the `publish` event (draft to published).
- `archiveById(id, context)`: applies the `archive` event (draft or published to archived).
- `unarchiveById(id, context)`: applies the `unarchive` event (archived back to draft).
- `applyEvent` (internal): shared flow. It loads the note scoped to what the caller may `update`, then checks `canApply`. It then computes the target with `statusAfter` and writes via `writeMove`. On success it records an audit entry and returns `generateSuccess(presentForCaller(...), 200)`.
- `writeMove` (internal): builds `{ status, publishedAt }`. `publishedAt` is stamped only when `shouldStampPublishedAt` says so, otherwise the existing value is kept. For non-published targets it calls `noteRepository.moveFrom(id, note.status, fields)`. For `published` it wraps the same write in `announceInTransaction`, emitting a `NOTE_PUBLISHED` outbox event (`noteId`, `userId`, `title`) in the same transaction, then emits the analytics event.
- `notAllowed` / `REFUSALS`: build the 409 response. Each event maps to its own error code and i18n message key (`NOTE_NOT_PUBLISHABLE`, `NOTE_NOT_ARCHIVABLE`, `NOTE_NOT_UNARCHIVABLE`), with `details: { status }`.
- `analysePublished` (internal): emits the `NOTE_PUBLISHED` analytics event with `note_id`.
- `TransitionResult`: `ResponseSuccess<Note> | ResponseReject`.

## Relationships
- **Domain** (`src/modules/notes/domain/index.ts`, `src/modules/notes/domain/lifecycle.ts`): supplies `canApply`, `statusAfter`, `isPublished`, `shouldStampPublishedAt` and the `NoteEvent` type, imported from `../domain`. Transition rules live there, not here.
- **Repository** (`src/modules/notes/repository.ts`) and **model** (`src/modules/notes/model.ts`): `findScoped` loads the note, `moveFrom` does the conditional write, and `NoteDocument` is the document type.
- **Access** (`src/kernel/access/query.ts`): `accessibleFilterFor(caller, 'Note', 'update')` scopes the lookup.
- **Outbox** (`src/kernel/outbox.ts`, `src/modules/notes/events.ts`): `announceInTransaction` and `NOTE_PUBLISHED` publish the domain event atomically with the move.
- **Audit** (`src/modules/notes/audit.ts`, `src/infrastructure/observability/audit.ts`): `recordAudit` is called with the notes audit action for a status change.
- **Analytics** (`src/modules/notes/analytics.ts`, `src/infrastructure/observability/analytics/index.ts`): `emitAnalyticsEvent` and `buildAnalyticsBase`.
- **HTTP response** (`src/infrastructure/http/response.ts`): `generateSuccess` and `generateReject`.
- **i18n** (`src/infrastructure/i18n/index.ts`): `t` for message text.
- **`./present`**: `presentForCaller` shapes the returned note.

## Notes
- Visibility is checked before legality. A note the caller can't update returns 404, so strangers learn nothing about it.
- There is no `If-Match`. Concurrency is handled by writing conditionally on the status that was read. A `null` result from `moveFrom` means a peer moved the note first, and that also returns the 409 (`notAllowed`).
- Audit is recorded for every successful move. The outbox event and analytics event are only for moves into `published`.
- The module header says to delete this file if the module has no lifecycle beyond create, edit and delete. It also links to `docs/understand/outbox.md#using-it`.
