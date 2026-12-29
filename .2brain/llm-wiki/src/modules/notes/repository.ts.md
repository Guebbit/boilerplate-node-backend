---
source: src/modules/notes/repository.ts
source_sha256: 6f07b4f2841fd7dfafc683aaf988083026cd253cf3896c2d51babb2adf4611f8
context_sha256: b56a361d43a7982cbcf1522f807b8a45c1e298ce3d4a0d6f2fb3e66a501565dc
generated_at: 2026-12-29T05:26:59.519536+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/repository.ts

## Purpose
The notes module's only data-access layer for the notes collection. It builds on the shared `createRepository` factory (CRUD and search) and adds the note-specific operations the collection needs: scoped reads, user-wide erasure, conditional status moves, image and translation writes, and sitemap queries. Per the file's header, nothing outside the module imports it. The module's service files are the entry point.

## Key elements
- **`noteRepository`**: the sole export. Its type is written out explicitly because TypeScript can't serialize the inferred Mongoose generics at an export boundary (TS7056). It is `Repository<NoteDocument, StoredNote>` plus the extras below.
- **Factory base** (`createRepository(noteModel, …)`): uses `applyNoteTransform` as the transform. `search` is configured with:
  - `id` mapped to `_id`
  - text search over `title` and `body`
  - sorting by `createdAt`, `title` and `status`
  - `status` deliberately not a free filter. It is a closed enum, so the service passes it as a scope.
- **`findScoped(id, scope)`**: finds one note by id with the authorization scope merged into the same query, so visibility is never checked after the read. It is `async` because `toObjectId` throws on a malformed id.
- **`deleteAllOf(userId, session)`**: inside the caller's transaction, reads the user's notes (only `imageUrl`), then deletes them all. It returns `ids` (all deleted notes) and `imageUrls` (the covers that existed). The caller removes the images after commit and takes the translated titles with it.
- **`moveFrom(id, before, fields, session?)`**: a compare-and-set status change built on `updateStatusIfIn`. It writes `status` and `publishedAt` only if the note still has the `before` status. It returns the saved note, or `null` if a peer moved it first. The optional session lets it share a transaction with an outbox row on publish.
- **`translatable`**: `translatableColumnsOf(noteModel)`, the translatable-columns helper for this model.
- **`writebackImage`**: `imageWritebackFor(noteModel)`, the image pipeline's writeback of the image result onto the note.
- **`countPublished()`**: the number of published notes, used to size sitemap files.
- **`publishedPage(skip, limit)`**: one sitemap page of published notes. It returns `{ id, updatedAt }` only, sorted by `_id` ascending so the order is stable.

## Relationships
- **`model.ts`**: supplies `noteModel`, `applyNoteTransform` and the `NoteDocument` type. **`presenter.ts`** supplies the `StoredNote` type.
- **`@infrastructure/persistence/create-repository`**: supplies the `createRepository` factory, `toObjectId` and the `Repository` type.
- **`conditional-status`**: `moveFrom` delegates to `updateStatusIfIn`.
- **`image-writeback`** and **`image.worker`**: `imageWritebackFor` builds `writebackImage`, typed as the worker's `ImageWriteback`.
- **`translatable-columns`**: supplies `translatableColumnsOf` and the `TranslatableColumns` type.
- **Module consumers**: the services (`crud`, `cover`, `personal-data`, `transition`), `sitemap.ts` and `module.ts` sit alongside it and presumably call it. The tests (`factories.ts`, `capabilities.test.ts`) are also related neighbors. The file itself doesn't show these call sites.

## Notes
- `deleteAllOf` and `moveFrom` take a Mongoose `ClientSession`. In `deleteAllOf` every write must use the caller's session.
- Image files and translated titles are not touched by `deleteAllOf`. It only reports them for the caller to clean up.
- Two doc comments are misplaced. The "image pipeline's writeback" comment sits above `translatable`, not `writebackImage`, and `translatable` has no comment of its own.
