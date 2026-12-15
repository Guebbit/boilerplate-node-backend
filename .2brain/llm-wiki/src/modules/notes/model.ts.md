---
source: src/modules/notes/model.ts
source_sha256: 963ba5b402efd411781b5e6e79456edfd01e7199d4d4abf2dca8ee5145a58b36
context_sha256: 829d6193336f4edeb1eab59e351bb6ca6d53f03add35f32f9702c250bd5f6594
generated_at: 2026-12-14T12:00:00.550543+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/model.ts

## Purpose
Defines the Mongoose schema, model and wire-shape serialization for a note (owner, status, optional cover image). It is the single collection definition shared by the repository and presenter.

## Key elements
- `NoteDocument`: Document interface derived from `Note`. It replaces `id`, `userId` and the date fields: `userId` is an `ObjectId`, and dates are native `Date`s. It adds `pendingImageKey?`, the quarantine key of an upload still waiting for its image-digest job.
- `NoteModel`: `Model<NoteDocument>` type alias.
- `noteSchema`: the schema, with these fields:
  - `userId` (required ObjectId).
  - `title` and `body` (both required strings).
  - `status`, an enum of `NoteStatus` that defaults to `NoteStatus.draft`.
  - `publishedAt`.
  - `imageUrl`, `thumbnailUrl` and `pendingImageKey`.
  - Timestamps are enabled. Two things are attached to the schema: `revisionPlugin` and a `{ userId: 1, createdAt: -1 }` index for the list screen (one owner's notes, newest first).
- `applyNoteTransform`: built with `applySerialization`. It maps `_id` to `id`, drops `__v`, omits `pendingImageKey`, and stringifies `userId`. It is exported so lean results, which bypass `toJSON`, use the same logic.
- `noteModel`: the `'Note'` model.
- `noteTranslationFieldRules`: a strict Zod object, `{ title: trimmedNoteTitle.optional() }`. It is the `fieldRules` for the `translatables` registry. The title is not nullable, so a translated title can't be cleared.

## Relationships
- `@infrastructure/persistence/revision-plugin`: provides `revisionPlugin`, the edit counter behind this resource's `ETag` and `If-Match`.
- `@infrastructure/persistence/serialize`: provides `applySerialization`.
- `./title-rule`: provides `trimmedNoteTitle`, used in the translation rules.
- `@types`: provides `NoteStatus` and the `Note` type.
- `./repository`: uses `applyNoteTransform` for lean results, per the file's comments.
- `./presenter`: shares the wire-shape transform, per the module doc.

## Notes
- The default-language title lives in the `title` column. Other languages are rows in `locales`' translations, and the default language has no row.
- `pendingImageKey` is stored on the document but never serialized.
- The schema holds native `Date`s. The JSON response turns them back into ISO strings.
