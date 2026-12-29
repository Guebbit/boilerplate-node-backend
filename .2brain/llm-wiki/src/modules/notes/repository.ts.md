---
source: src/modules/notes/repository.ts
source_sha256: 6f07b4f2841fd7dfafc683aaf988083026cd253cf3896c2d51babb2adf4611f8
context_sha256: b56a361d43a7982cbcf1522f807b8a45c1e298ce3d4a0d6f2fb3e66a501565dc
generated_at: 2026-12-29T06:31:15.800961+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/repository.ts

## Purpose
The notes module's single access point to its Mongo collection. It builds on the shared `createRepository` factory, which supplies CRUD and search, and adds the operations only notes need: scoped lookup, per-user erasure, conditional status moves, translatable-column and image-writeback hooks, and sitemap queries. Per its header, nothing outside the module imports it. The services are the way in.

## Key elements
- `noteRepository` is the only export. It is explicitly typed as `Repository<NoteDocument, StoredNote>` plus extras, because an inferred type is too large for TypeScript to serialize at an export boundary (TS7056).
- Factory part: `createRepository(noteModel, { transform: applyNoteTransform, searchable })`.
  - `searchable` allows an `id` (`_id`) object-id filter, text search on `title` and `body`, and sorting by `createdAt`, `title` and `status`.
  - `status` is deliberately not a free filter. The service passes it as a scope instead.
- `findScoped(id, scope)` finds one note by `_id` with the authorization scope merged into the same query, so visibility is never checked after the read. It is `async` because `toObjectId` throws on a malformed id.
- `deleteAllOf(userId, session)` runs inside the caller's transaction. It reads the user's notes (only `imageUrl`), then runs `deleteMany`. It returns `{ ids, imageUrls }`: `ids` lets the caller remove translated titles, and `imageUrls` lets it remove cover images after the commit.
- `moveFrom(id, before, fields, session?)` is a compare-and-set status change built on `updateStatusIfIn`. It writes `status` and `publishedAt` only if the note still has the `before` status. It returns `null` if a peer moved it first, so only one concurrent request wins.
- `translatable` is `translatableColumnsOf(noteModel)`.
- `writebackImage` is `imageWritebackFor(noteModel)`, the image pipeline's writeback.
- `countPublished()` counts notes with `NoteStatus.published`.
- `publishedPage(skip, limit)` returns `{ id, updatedAt }` for published notes, sorted by `_id`, for sitemap files.

## Relationships
- `./model` supplies `noteModel`, `applyNoteTransform` and the `NoteDocument` type. `./presenter` supplies the `StoredNote` type.
- `@infrastructure/persistence/create-repository` supplies `createRepository`, `toObjectId` and the `Repository` type.
- `conditional-status` supplies `updateStatusIfIn`, which backs `moveFrom`.
- `translatable-columns` supplies `translatableColumnsOf` and the `TranslatableColumns` type.
- `image-writeback` supplies `imageWritebackFor`. The `ImageWriteback` type comes from `adapters/image.worker`.
- The notes services (`crud`, `cover`, `transition`, `personal-data`) are the module's consumers. Judging from the repository's methods, `transition` likely uses `moveFrom`, `personal-data` likely uses `deleteAllOf`, and `sitemap` likely uses `countPublished` and `publishedPage`. The file itself doesn't show these callers.
- `module.ts`, the test `factories.ts` and `capabilities.test.ts` are also graph neighbors. The file shows no interaction with them.

## Notes
- `deleteAllOf` requires every write to take the passed `session`.
- Image URL removal and translated-title cleanup are left to the caller. The repository only reports what to remove.
- The doc comment above `translatable` describes the image writeback ("matches on the pending key, so a stale or repeated job changes nothing"). It sits above `translatable` but appears to describe `writebackImage`.
