---
source: src/modules/notes/controllers/update-note.ts
source_sha256: f68d6811d58a3c50a75eda9161f82a2af7006b12dbbc0095e4ca78ee65cfc2b7
context_sha256: 91da7b8e923162351976ba0641aa6e0072ac306f099de0f75578f0e52c02f490
generated_at: 2026-12-14T11:59:02.618010+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/controllers/update-note.ts

## Purpose
Defines the HTTP controllers for `PUT /notes/:id` (replace) and `PATCH /notes/:id` (merge). Both share one pipeline built by the shared update factory. The factory also handles the id check, `If-Match` and the `ETag`. This file supplies only the note-specific parts: the two body schemas and the service call.

## Key elements
- `replaceTrimmedBody`: `ReplaceNoteByIdBody` with `title` and `body` trimmed first. A whitespace-only value therefore fails as a field-level 422 instead of being stored as a blank column.
- `updateTrimmedBody`: `UpdateNoteByIdBody` with the same trimming. `title` uses `trimmedNoteTitle.optional()` and `body` uses `trimmedInto(...body.unwrap()).optional()`, so an omitted field stays omitted.
- `replaceNote` and `updateNote`: exported handlers, destructured from `createUpdateController(...)` as `replace` and `update`. The factory is configured with:
  - `versioned: true`
  - `entity: 'note'`
  - `notFoundKey: 'notes.not-found'`
  - `replaceSchema` and `patchSchema`
  - `update`, which calls `noteService.updateById(id, changes, callerContextOf(request))`
  - `present`, an identity function, because the service already returns the contract's shape

## Relationships
- `src/infrastructure/surfaces/create-update-controller.ts`: supplies `createUpdateController`, which builds both handlers.
- `src/infrastructure/http/schemas.ts`: supplies `trimmedInto`, used to wrap the field schemas.
- `src/infrastructure/http/request.ts`: supplies `callerContextOf`, which turns the request into the caller context passed to the service.
- `src/modules/notes/title-rule.ts`: supplies `trimmedNoteTitle`, the title rule reused for PATCH.
- `src/modules/notes/services/index.ts`: supplies `noteService`, whose `updateById` does the actual update.
- `src/modules/notes/routes.ts`: the neighbor graph links it to this file. It presumably mounts `replaceNote` and `updateNote`, but that wiring isn't visible here.

## Notes
- The generated `ReplaceNoteByIdBody` and `UpdateNoteByIdBody` schemas come from `@api/schemas.zod` and are extended here.
- PUT trims the title with `trimmedInto(ReplaceNoteByIdBody.shape.title)`. PATCH reuses `trimmedNoteTitle` from `title-rule.ts` instead.
- `versioned: true` enables the factory's `If-Match`/`ETag` handling for notes.
- Further background is in `docs/understand/write-methods.md#put-—-replace`.
