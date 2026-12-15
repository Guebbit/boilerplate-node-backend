---
source: src/modules/notes/services/cover.ts
source_sha256: 0c5907c9a2aa46d291c38404b88080fb254cdc470f54c32039d4c54ecfe8b992
context_sha256: 6b14de27fa7a78fd9f2361d160af4529c4d7dc31f1dc07aa8149a51474580f26
generated_at: 2026-12-14T12:03:03.057880+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/cover.ts

## Purpose
Implements the note cover-image upload capability. It applies the image fields produced by the upload middleware to a note, hands a still-pending image to the digest pipeline, and removes the cover it replaced. The header marks it as deletable if the module has no upload (along with the controller, route, contract path and manifest entry).

## Key elements
- `NOTE_IMAGE_COLLECTION` (`'notes'`): the collection key carried in the image digest job payload. It must match the string `module.ts` registers under `imageTargets`.
- `setCover(id, image, context)`: the exported entry point.
  - It loads the note with `noteRepository.findScoped`, filtered by `accessibleFilterFor(caller, 'Note', 'update')`.
  - If no note is found or the caller can't update it, it returns a 404 reject with `t('notes.not-found')`.
  - Otherwise it calls `applyCover`.
  - It returns `Promise<ResponseSuccess<Note> | ResponseReject>`.
- `applyCover` (module-private): does the write in this order:
  1. `applyImageWriteback(note, image)` updates the url, thumbnail and pending key together and returns the replaced url.
  2. `noteRepository.save(note)`.
  3. `afterCommit('image enqueue', …)` runs `enqueueIfImagePending(saved, NOTE_IMAGE_COLLECTION, noteRepository.writebackImage)`.
  4. The old cover is deleted via the image store's `remove`.
  5. `recordAudit` writes a `NOTE_COVER_CHANGED` success entry (target type `note`).
  6. It returns a 200 `generateSuccess` containing `presentForCaller(saved, context)`.

## Relationships
- `src/infrastructure/adapters/image-store.ts`: supplies `applyImageWriteback` and the `imageStore` used to remove the replaced cover.
- `src/infrastructure/adapters/image.worker.ts`: `enqueueIfImagePending` queues the digest job for a pending image.
- `src/infrastructure/runtime/after-commit.ts`: `afterCommit` wraps the enqueue so that a failed hand-off is logged and the saved cover is still returned.
- `src/infrastructure/http/uploads.ts`: provides the `ImageChanges` type for the middleware output.
- `src/infrastructure/http/response.ts`: provides `generateSuccess`, `generateReject` and the response types.
- `src/infrastructure/i18n/index.ts`: provides `t` for the 404 message. `src/infrastructure/i18n/context.ts` is a neighbor, but this file doesn't import it directly.
- `src/infrastructure/observability/audit.ts` and `src/modules/notes/audit.ts`: `recordAudit` and the notes audit action for a cover change (`NOTE_COVER_CHANGED`).
- `src/kernel/access/query.ts`: `accessibleFilterFor` scopes the lookup to notes the caller may update.
- `src/modules/notes/repository.ts`: `findScoped`, `save` and `writebackImage`.
- `src/modules/notes/model.ts`: provides the `NoteDocument` type.
- `src/modules/notes/services/present.ts`: `presentForCaller` shapes the returned note.
- `src/modules/notes/module.ts`: registers the `imageTargets` entry that uses the same collection key.
- `src/modules/notes/services/index.ts`: a neighbor in the graph. This file doesn't reference it directly.

## Notes
- The old cover is deleted only after the save has landed, never before.
- The image enqueue runs after the commit. If it fails, the failure is logged and the response still succeeds.
- The 404 is the same whether the note doesn't exist or the caller lacks `update` access.
