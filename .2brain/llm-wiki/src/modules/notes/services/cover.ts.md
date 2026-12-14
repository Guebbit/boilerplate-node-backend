---
source: src/modules/notes/services/cover.ts
source_sha256: 0c5907c9a2aa46d291c38404b88080fb254cdc470f54c32039d4c54ecfe8b992
context_sha256: 6b14de27fa7a78fd9f2361d160af4529c4d7dc31f1dc07aa8149a51474580f26
generated_at: 2026-12-14T08:16:26.969797+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/cover.ts

## Purpose
Service for a note's cover image. It applies the output of the upload middleware to a note, hands a still-pending image to the digest pipeline, and deletes the cover it replaced. The header marks it as the module's upload capability, to be deleted along with the controller, route, contract path and manifest entry if the module has no upload.

## Key elements
- `NOTE_IMAGE_COLLECTION` (`'notes'`): the key used as `ImageDigestJobPayload.collection`. It must match the `imageTargets` entry registered in `module.ts`.
- `setCover(id, image, context)`: the exported entry point.
  - It loads the note with `noteRepository.findScoped`, filtered by `accessibleFilterFor(caller, 'Note', 'update')`.
  - It returns a 404 reject (`t('notes.not-found')`) when no editable note matches the id.
  - Otherwise it calls `applyCover`.
- `applyCover(note, image, context)`: internal. It runs these steps in order:
  1. `applyImageWriteback(note, image)` updates the url, thumbnail and pending key together. It returns the replaced url.
  2. `noteRepository.save(note)` saves the note.
  3. `afterCommit` runs `enqueueIfImagePending(saved, NOTE_IMAGE_COLLECTION, noteRepository.writebackImage)`.
  4. `imageStore.remove(replaced)` deletes the old cover.
  5. `recordAudit` writes `NOTE_COVER_CHANGED` (outcome success, targetType `note`).
  6. It returns `generateSuccess(presentForCaller(saved, context), 200)`.

## Relationships
- `src/infrastructure/adapters/image-store.ts`: supplies `applyImageWriteback` (mutates the note and returns the old url) and `imageStore`, whose `remove` deletes the replaced cover.
- `src/infrastructure/adapters/image.worker.ts`: `enqueueIfImagePending` queues the digest job for an image that is still pending.
- `src/infrastructure/http/uploads.ts`: provides the `ImageChanges` type, which is the middleware output this service consumes.
- `src/infrastructure/http/response.ts`: `generateSuccess`, `generateReject` and the response types.
- `src/infrastructure/i18n/index.ts`: `t` for the not-found message.
- `src/infrastructure/observability/audit.ts` and `src/modules/notes/audit.ts`: `recordAudit` and the `notesAuditActions` constants.
- `src/infrastructure/runtime/after-commit.ts`: `afterCommit` wraps the enqueue.
- `src/kernel/access/query.ts`: `accessibleFilterFor` restricts the lookup to notes the caller may update.
- `src/modules/notes/repository.ts`: `noteRepository` supplies `findScoped`, `save` and `writebackImage`; the last is passed to `enqueueIfImagePending` as the writeback callback.
- `src/modules/notes/model.ts`: the `NoteDocument` type.
- `src/modules/notes/services/present.ts`: `presentForCaller` shapes the response.
- `src/modules/notes/module.ts`: registers the `imageTargets` entry that `NOTE_IMAGE_COLLECTION` must match.

## Notes
- The old image is removed only after the save has landed. The enqueue happens after the commit, and a failed hand-off is logged while the saved cover is still returned.
- A missing note and a note the caller may not update both give the same 404.
