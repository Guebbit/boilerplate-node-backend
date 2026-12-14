---
source: src/modules/notes/controllers/update-note.ts
source_sha256: f68d6811d58a3c50a75eda9161f82a2af7006b12dbbc0095e4ca78ee65cfc2b7
context_sha256: 91da7b8e923162351976ba0641aa6e0072ac306f099de0f75578f0e52c02f490
generated_at: 2026-12-14T08:13:20.341776+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/update-note.ts

## Purpose
Defines the HTTP controllers for `PUT /notes/:id` (replace) and `PATCH /notes/:id` (merge). Both are produced by the shared update controller factory, which handles the id check, `If-Match` and the `ETag`. This file supplies only the note-specific parts: the two body schemas and the service call.

## Key elements
- `replaceTrimmedBody`: `ReplaceNoteByIdBody` extended so `title` and `body` are trimmed first (via `trimmedInto`). A whitespace-only value like `"   "` produces a field-level 422 instead of a blank column.
- `updateTrimmedBody`: `UpdateNoteByIdBody` extended with the same trimming. `title` uses `trimmedNoteTitle.optional()`. `body` uses `trimmedInto(...body.unwrap()).optional()`. An omitted field stays omitted.
- `replaceNote` / `updateNote` (exported): the `replace` and `update` handlers destructured from `createUpdateController`. The factory is configured with:
  - `versioned: true`
  - `entity: 'note'`
  - `notFoundKey: 'notes.not-found'`
  - `replaceSchema` and `patchSchema`, set to the two trimmed schemas above
  - an `update` callback that calls `noteService.updateById(id, changes, callerContextOf(request))`
  - `present: (note) => note`, an identity function because the service already returns the contract's shape

## Relationships
- `src/infrastructure/surfaces/create-update-controller.ts`: the factory that builds both handlers.
- `src/infrastructure/http/schemas.ts`: provides `trimmedInto`, used to build the trimmed field schemas.
- `src/infrastructure/http/request.ts`: provides `callerContextOf`, which turns the request into the caller context passed to the service.
- `src/modules/notes/title-rule.ts`: provides `trimmedNoteTitle`, used for the PATCH `title` field.
- `src/modules/notes/services/index.ts`: provides `noteService`, whose `updateById` performs the update.
- `src/modules/notes/routes.ts`: a graph neighbor of this file. The file's own header says it covers `PUT` and `PATCH /notes/:id`.

## Notes
- The base `ReplaceNoteByIdBody` and `UpdateNoteByIdBody` schemas come from `@api/schemas.zod` and are extended here.
- The PUT `title` is trimmed with the generic `trimmedInto`, while the PATCH `title` uses the notes-specific `trimmedNoteTitle`. Both aim at the same trimming behavior, but they are built differently.
- Further background is in `docs/understand/write-methods.md#put-—-replace`.
