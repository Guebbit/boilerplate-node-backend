---
source: src/infrastructure/persistence/translatable-columns.ts
source_sha256: 5ee86ca6ec4c27d17ce82f8056d2433199edcd5e43306df7d6077e785c97158e
context_sha256: bcf05a9d0c968d2c5ec0cd033497fc1fcbcea2497997c88f500d3d8cd693be3b
generated_at: 2026-12-14T10:54:10.247346+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/translatable-columns.ts

## Purpose
Builds, from a Mongoose model, the three operations a translation port needs from an owning module: check that an entity exists (via its edit revision), read its default-language text, and stamp it as edited. A module such as `notes` gets these from its model instead of writing them by hand. It follows the same pattern as `reencryptOf(model)`, a function of the model.

## Key elements
- `TranslatableColumns` (interface): the shape the translation port (`TranslatableTarget`) asks for.
  - `revisionOf(entityId)`: returns the document's `editRevision`, or `0` if it has never been edited. Returns `undefined` if no document has that id. It does not take a session and is not scoped.
  - `sourceOf(entityId, fields, session?)`: returns the document's own text for the named columns, which is the default language that every translation row copies.
    - Columns that don't hold a string are left out of the result. They are never returned as `''`, so the same text always produces the same digest.
    - Returns `undefined` if no document has that id.
    - An optional session joins the caller's transaction.
  - `markEdited(entityId, session?)`: stamps the document as edited so its version (the ETag) moves even when no column changed.
    - Resolves to a boolean saying whether the row is there; `false` means the owner is gone.
    - Throws `PreconditionFailedError` when an open `If-Match` precondition no longer matches.
- `translatableColumnsOf(model)`: factory that returns a `TranslatableColumns` implementation for the given model.

## Relationships
- `create-repository.ts`: provides `toObjectId`, which converts the string ids. It throws on a malformed id.
- `revision-plugin.ts`: provides `EDIT_REVISION`, the counter field that `revisionOf` projects and that the precondition fence is built on. The plugin sees the `updatedAt` stamp written by `markEdited` and adds the `$inc` of the counter.
- `versioning.ts`: provides `preconditionFilter`, which builds the `If-Match` fence for `markEdited`, and `PreconditionFailedError`.
- `src/modules/notes/repository.ts`: the owning module that is described as using these helpers, built from its own model.

## Notes
- `markEdited` writes `{ $set: { updatedAt: new Date() } }` with `timestamps: false`. Mongoose adds no `$set` to an empty update, so the stamp is written by hand.
- `markEdited` only throws `PreconditionFailedError` when nothing matched and the fence is non-empty. Without a precondition, no match returns `false`.
- `revisionOf` and `sourceOf` are `async`, so a malformed id from `toObjectId` becomes a rejected promise and not a synchronous throw.
- `sourceOf` builds its projection from the field names at runtime, because a generic `TDocument` cannot express those names in types.
