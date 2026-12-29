---
source: src/modules/notes/services/cover.ts
source_sha256: bb6ff1903e9b20082562d62aad53c90defbe272ffd21f10d027b99846e71782a
context_sha256: 6b14de27fa7a78fd9f2361d160af4529c4d7dc31f1dc07aa8149a51474580f26
generated_at: 2026-12-29T06:31:28.588708+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/cover.ts

## Purpose
Implements the "note cover image" upload capability for the notes module. It takes the image fields the upload middleware produced, writes them onto a note, hands a still-pending image to the digest pipeline, deletes the cover it replaced, and records an audit entry. It is the template for any module with an upload, and can be deleted if the module has none.

## Key elements
- `NOTE_IMAGE_COLLECTION` (`'notes'`): the collection key carried in `ImageDigestJobPayload.collection`. It must match the string `module.ts` registers its `imageTargets` entry under.
- `setCover(id, image, context)`: the exported entry point.
  - Loads the note with `noteRepository.findScoped`, filtered by `accessibleFilterFor(caller, 'Note', 'update')`.
  - Returns a 404 reject (`notes.not-found`) if the caller can't edit a note with that id.
  - Otherwise delegates to `applyCover`.
- `applyCover(note, image, context)`: internal and not exported. It runs these steps in order:
  1. `applyImageWriteback` sets url, thumbnail and pending key together and returns the replaced url.
  2. `noteRepository.save`.
  3. `afterCommit` enqueues the image job through `enqueueIfImagePending`, with `noteRepository.writebackImage` as the writeback.
  4. `imageStore.remove(replaced)` deletes the old file.
  5. `recordAudit` logs `NOTE_COVER_CHANGED`.
  6. Returns a 200 `generateSuccess` with `presentForCaller(saved, context)`.

## Relationships
- **Upload types:** `uploads.ts` supplies the `ImageChanges` type. The middleware produces these values.
- **Image adapters:** `image-store.ts` provides `applyImageWriteback` and `imageStore.remove`. `image.worker.ts` provides `enqueueIfImagePending`. `module.ts` registers the matching `imageTargets` entry.
- **Runtime:** `after-commit.ts` supplies `afterCommit`, which wraps the enqueue.
- **Persistence and access:** `repository.ts` provides `findScoped`, `save` and `writebackImage`. `model.ts` provides `NoteDocument`. `kernel/access/query.ts` provides `accessibleFilterFor`.
- **Responses and i18n:** `response.ts` provides `generateSuccess` and `generateReject`. `i18n` provides `t`.
- **Audit:** `observability/audit.ts` provides `recordAudit`. `notes/audit.ts` provides `notesAuditActions`.
- **Presentation:** `present.ts` provides `presentForCaller`, which shapes the returned note.
- `services/index.ts` is a neighbor in the graph. The file itself doesn't show how it is used there.

## Notes
- The `image` argument must be server-decided (from `readUploadedImage`), never a caller-supplied string. A forged `imageUrl` would make the next cover change or delete target that file.
- The old cover is removed only after the save succeeds.
- The image enqueue runs after the commit. A failed hand-off is logged and the saved cover is still returned.
- A missing note and a note the caller may not edit both return 404.
