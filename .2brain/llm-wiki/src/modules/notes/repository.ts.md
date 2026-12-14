---
source: src/modules/notes/repository.ts
source_sha256: 6f07b4f2841fd7dfafc683aaf988083026cd253cf3896c2d51babb2adf4611f8
context_sha256: 4e823de27c7c010e6c16fb747d9f53613ce2086a23f0831bf0846dacadf516f3
generated_at: 2026-12-14T08:15:31.933331+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/repository.ts

## Purpose
The single data-access point for the notes collection. It builds the standard CRUD and search repository from the shared factory, then adds the operations only notes need: scoped lookup, per-user erasure, conditional status moves, translatable-column and image writebacks, and sitemap queries. Per the module header, nothing outside the module imports it; the services are the door.

## Key elements
- `noteRepository`: the exported object, spread from `createRepository(noteModel, ...)` plus the extras below. It is typed explicitly as `Repository<NoteDocument, StoredNote> & {...}` because an inferred Mongoose type is too large for TypeScript to serialize at an export boundary (TS7056).
- Factory config: uses `applyNoteTransform`. `search` accepts `id` (mapped to `_id`), text on `title` and `body`, and sorting by `createdAt`, `title` and `status`. `status` is deliberately not a free filter; the service passes it as a scope.
- `findScoped(id, scope)`: finds one note by id with the authorization scope merged into the same query, so visibility is never checked after the read. It is `async` because `toObjectId` throws on a malformed id.
- `deleteAllOf(userId, session)`: inside the caller's transaction, reads the user's notes (`imageUrl` only), deletes them, and returns `{ ids, imageUrls }`. The caller uses `ids` to remove translated titles and `imageUrls` to remove cover images after commit.
- `moveFrom(id, before, fields, session?)`: a compare-and-set status change built on `updateStatusIfIn`. It writes `status` and `publishedAt` only if the note still has the `before` status, and returns `null` if a peer moved it first.
- `translatable`: from `translatableColumnsOf(noteModel)`.
- `writebackImage`: from `imageWritebackFor(noteModel)`, the image pipeline's writeback.
- `countPublished()`: counts notes with status `published`.
- `publishedPage(skip, limit)`: returns `{ id, updatedAt }` for published notes, sorted by `_id`, for sitemap paging.

## Relationships
- `model.ts`: supplies `noteModel`, `applyNoteTransform` and the `NoteDocument` type.
- `presenter.ts`: supplies the `StoredNote` type.
- `@infrastructure/persistence/create-repository`: supplies `createRepository`, `toObjectId` and the `Repository` type.
- `conditional-status`: `updateStatusIfIn` backs `moveFrom`.
- `translatable-columns` and `image-writeback`: provide `translatable` and `writebackImage`.
- `image.worker.ts`: provides the `ImageWriteback` type.
- The `services/` (`crud`, `cover`, `personal-data`, `transition`) and `sitemap.ts` are the likely callers. The operations here match their jobs: CRUD and scoped reads, cover images, erasure, status transitions, and sitemap listing. The file itself only states that the service layer is the entry point.
- `module.ts`, `src/modules/notes/tests/factories.ts` and `scenarios/notes.ts` are graph neighbors; this file shows no direct interaction with them.

## Notes
- `moveFrom` guards against concurrent transitions: two requests that both read `draft` can't both succeed, so only one announces.
- Every write in `deleteAllOf` must use the passed `session`, because it runs inside the hard delete's transaction.
- The doc comment above `translatable` describes the image writeback (matching on the pending key, so stale or repeated jobs change nothing). It sits on the wrong member, since `writebackImage` is the one that implements it.
