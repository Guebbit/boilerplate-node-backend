---
source: src/modules/notes/services/cover.ts
source_sha256: bb6ff1903e9b20082562d62aad53c90defbe272ffd21f10d027b99846e71782a
context_sha256: 6b14de27fa7a78fd9f2361d160af4529c4d7dc31f1dc07aa8149a51474580f26
generated_at: 2026-12-29T05:27:07.875800+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/services/cover.ts

## Purpose
Implements the "note cover image" upload capability for the notes module. It writes the image fields produced by the upload middleware onto a note, hands a still-pending image to the image digest pipeline, and removes the cover it replaced. The file's header marks it as the module's upload capability, and it can be deleted along with the controller, route, contract path and manifest entry if the module has no upload.

## Key elements
- `NOTE_IMAGE_COLLECTION` (`'notes'`): the key used as `ImageDigestJobPayload.collection`. It must match the string `module.ts` registers its `imageTargets` entry under.
- `setCover(id, image, context)`: the exported entry point.
  - It loads the note with `noteRepository.findScoped`, filtered by `accessibleFilterFor(caller, 'Note', 'update')`.
  - It returns a 404 reject (`notes.not-found`) if the note is missing or the caller may not update it.
  - Otherwise it calls `applyCover`.
- `applyCover(note, image, context)`: internal, not exported. In order, it:
  1. Applies the image fields with `applyImageWriteback`, which returns the old URL.
  2. Saves the note with `noteRepository.save`.
  3. Calls `enqueueIfImagePending` inside `afterCommit`, passing `noteRepository.writebackImage` as the writeback.
  4. Removes the replaced image with `imageStore.remove`.
  5. Records an audit entry, `NOTE_COVER_CHANGED` with outcome `success`.
  6. Returns a 200 success carrying `presentForCaller(saved, context)`.

## Relationships
- `infrastructure/adapters/image-store`: provides `applyImageWriteback`, which sets the URL, thumbnail and pending key together and returns the old URL, and `imageStore.remove`, which deletes the replaced file.
- `infrastructure/adapters/image.worker`: `enqueueIfImagePending` queues the digest job for the saved note.
- `infrastructure/runtime/after-commit`: `afterCommit` wraps the enqueue so a failed hand-off is logged and does not fail the request.
- `infrastructure/http/uploads`: supplies the `ImageChanges` type for the upload middleware's output.
- `infrastructure/http/response`: `generateSuccess` and `generateReject` build the return values.
- `infrastructure/i18n`: `t` produces the 404 message.
- `infrastructure/observability/audit` with `modules/notes/audit`: `recordAudit` records the `notesAuditActions.NOTE_COVER_CHANGED` action.
- `kernel/access/query`: `accessibleFilterFor` scopes the lookup to notes the caller may update.
- `modules/notes/repository`: `noteRepository` provides `findScoped`, `save` and `writebackImage`.
- `modules/notes/model`: `NoteDocument` is the type of the loaded note.
- `modules/notes/services/present`: `presentForCaller` shapes the response.
- `modules/notes/module`: registers the `imageTargets` entry under the same collection key.

## Notes
- The old image is deleted only after the save has landed, never before.
- `image` must come from the server-side upload middleware (`readUploadedImage`), never from a caller-supplied string. A made-up `imageUrl` would make the next cover change or delete target that file.
- A missing note and a note the caller cannot edit both give the same 404.
- The enqueue runs after the commit. If it fails, the failure is logged and the saved cover is still returned.
