---
source: src/modules/notes/repository.ts
source_sha256: 6f07b4f2841fd7dfafc683aaf988083026cd253cf3896c2d51babb2adf4611f8
context_sha256: 4e823de27c7c010e6c16fb747d9f53613ce2086a23f0831bf0846dacadf516f3
generated_at: 2026-12-14T12:01:48.287256+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/repository.ts

## Purpose
The notes module's data-access layer, and the only door to the notes collection. It takes the shared CRUD and search repository from `createRepository` and adds the operations that only notes need: scoped reads, user erasure, conditional status moves, image and translation writes, and sitemap queries. Per its header, nothing outside the module imports it. The service layer is the entry point.

## Key elements
- **`noteRepository`** is the single export. Its type is written out by hand because an inferred Mongoose type is too large for TypeScript to serialize at an export boundary (TS7056). It is the shared `Repository<NoteDocument, StoredNote>` plus these extras:
  - **Base CRUD and search** come from `createRepository(noteModel, …)` with `applyNoteTransform`. Search accepts an `id` (mapped to `_id`), text search over `title` and `body`, and sorting by `createdAt`, `title` or `status`. `status` is deliberately not a free filter. The service passes it as a scope because it is a closed enum.
  - **`findScoped(id, scope)`** finds one note by id with the authorization scope in the same query, so visibility is never checked after the read. It is `async` because `toObjectId` throws on a malformed id.
  - **`deleteAllOf(userId, session)`** deletes every note a user owns inside the caller's transaction. It returns `ids` of the deleted notes and `imageUrls` of their covers. The caller uses `ids` to remove translated titles and `imageUrls` to remove images after commit.
  - **`moveFrom(id, before, fields, session?)`** is a compare-and-set status change built on `updateStatusIfIn`. It writes `status` and `publishedAt` only if the note still has the `before` status. It returns the saved note, or `null` if a peer changed the status first. A publish can pass a session so the move shares a transaction with the outbox row.
  - **`translatable`** comes from `translatableColumnsOf(noteModel)`.
  - **`writebackImage`** comes from `imageWritebackFor(noteModel)`. It is the image pipeline's writeback.
  - **`countPublished()`** counts notes with status `published`, which a sitemap uses to size its files.
  - **`publishedPage(skip, limit)`** returns `{ id, updatedAt }` for published notes, ordered by `_id`, for sitemap paging.

## Relationships
- **`src/modules/notes/model.ts`** supplies `noteModel`, `NoteDocument` and `applyNoteTransform`.
- **`src/modules/notes/presenter.ts`** supplies the `StoredNote` type.
- **`src/infrastructure/persistence/*`** supplies the building blocks:
  - `create-repository.ts` provides `createRepository`, `toObjectId` and the `Repository` type.
  - `conditional-status.ts` provides the conditional status update behind `moveFrom`.
  - `image-writeback.ts` and `translatable-columns.ts` provide the factories behind `writebackImage` and `translatable`.
- **`src/infrastructure/adapters/image.worker.ts`** supplies the `ImageWriteback` type that `writebackImage` is typed as.
- **`src/modules/notes/services/crud.ts`, `src/modules/notes/services/cover.ts`, `src/modules/notes/services/transition.ts` and `src/modules/notes/services/personal-data.ts`** are the services that use it, since the services are the door to the repository. The header states this rule, but the file does not show which service calls which method.
- **`src/modules/notes/sitemap.ts`** is the likely consumer of `countPublished` and `publishedPage`, which are described as sitemap queries.
- **`src/modules/notes/module.ts`, `src/modules/notes/tests/factories.ts` and `scenarios/notes.ts`** are related through the dependency graph. The file shows no direct interaction with them.

## Notes
- The doc comment above `translatable` describes the image writeback ("matches on the pending key, so a stale or repeated job changes nothing"). It sits on `translatable`, though it appears to belong to `writebackImage`.
- `deleteAllOf` reads the rows (selecting only `imageUrl`) and then deletes them, both under the passed session. Any other write added there must also take the session.
- Image files and translated titles are not removed here. The caller does that using the returned `ids` and `imageUrls`.
