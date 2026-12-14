---
source: src/modules/notes/model.ts
source_sha256: 963ba5b402efd411781b5e6e79456edfd01e7199d4d4abf2dca8ee5145a58b36
context_sha256: 829d6193336f4edeb1eab59e351bb6ca6d53f03add35f32f9702c250bd5f6594
generated_at: 2026-12-14T08:14:09.887203+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/model.ts

## Purpose
Defines the Mongoose schema, model and document types for a note (owner, status, optional cover images) and the wire-shape serialization transform shared by the repository and presenter. It is the notes module's single collection definition.

## Key elements
- `NoteDocument`: document interface. It extends `Note` from `@types` minus `id`, `userId` and the date fields. It re-adds `userId` as an `ObjectId`, and `publishedAt`, `createdAt` and `updatedAt` as native `Date`s. It also adds `pendingImageKey`, bookkeeping for the image digest pipeline holding the quarantine key of an upload still waiting for its job.
- `NoteModel`: `Model<NoteDocument>` type alias.
- `noteSchema`: the schema, with these fields:
  - `userId` (required ObjectId)
  - `title` (required) and `body` (required)
  - `status` (enum from `NoteStatus`, default `NoteStatus.draft`)
  - `publishedAt`
  - `imageUrl`
  - `thumbnailUrl`
  - `pendingImageKey`
  
  It uses `timestamps: true`, applies `revisionPlugin`, and has an index on `{ userId: 1, createdAt: -1 }` for the list screen (one owner's notes, newest first).
- `applyNoteTransform`: built with `applySerialization(noteSchema, …)`. It normalizes serialized notes (`_id` to `id`, `__v` dropped), omits `pendingImageKey`, and converts `userId` to a string. It is exported so lean results, which bypass `toJSON`, can use the same logic.
- `noteModel`: the compiled model, registered as `'Note'`.
- `noteTranslationFieldRules`: a strict Zod object with an optional `trimmedNoteTitle` `title`. It is meant as the `fieldRules` entry for the `translatables` registry.

## Relationships
- `@infrastructure/persistence/revision-plugin` supplies `revisionPlugin`, the edit counter behind the resource's `ETag` / `If-Match`.
- `@infrastructure/persistence/serialize` supplies `applySerialization`, used to build `applyNoteTransform`.
- `./title-rule` supplies `trimmedNoteTitle`, used in `noteTranslationFieldRules`.
- `@types` supplies `Note` and `NoteStatus`.
- `./repository` uses `applyNoteTransform` for lean results, per the file's comments.
- The `presenter` shares the wire-shape transform, per the module doc.

## Notes
- The default-language title lives in the `title` column. Other languages are stored as translation rows in `locales`, and the default language has no row.
- The translation rules make the title non-nullable, so a translated title cannot be cleared through the translator.
- `pendingImageKey` is stored on the document but never appears in serialized output.
- Mongoose holds dates as native `Date`s, and the JSON response turns them back into ISO strings.
