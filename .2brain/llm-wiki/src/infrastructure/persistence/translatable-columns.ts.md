---
source: src/infrastructure/persistence/translatable-columns.ts
source_sha256: 5ee86ca6ec4c27d17ce82f8056d2433199edcd5e43306df7d6077e785c97158e
context_sha256: 9a508df4b9676dac3d057cf33fe5efd4158b866e38c1d28ecd92de57bf1a2d35
generated_at: 2026-12-14T08:02:37.287173+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/translatable-columns.ts

## Purpose
Builds, from a Mongoose model, the three operations a translation port needs from an owning module: check that an entity exists (via its edit revision), read its default-language text, and stamp it as edited. The owning module (`notes`) gets these generated from its model rather than writing them by hand. It follows the same pattern as `reencryptOf(model)`: a function of the model.

## Key elements
- `TranslatableColumns` (interface): the shape `TranslatableTarget` asks for.
  - `revisionOf(entityId)`: returns the document's `editRevision` (`0` if never edited), or `undefined` if no document has that id. It works in any scope.
  - `sourceOf(entityId, fields, session?)`: returns `{ field: string }` for the named columns, which hold the default-language text. Columns without a string value are omitted, never set to `''`, so identical text always digests the same. Returns `undefined` if the document is missing. The optional `session` joins the caller's transaction.
  - `markEdited(entityId, session?)`: stamps the document as edited so its version (ETag) changes even if no column changed. Resolves to a boolean saying whether the row exists; a falsy result means the owner is gone, so nothing may be written for it. Throws `PreconditionFailedError` if an open `If-Match` precondition no longer matches.
- `translatableColumnsOf(model)`: factory that returns a `TranslatableColumns` implementation for one collection's model.

## Relationships
- `create-repository.ts`: provides `toObjectId`, used to convert every `entityId` to an `ObjectId`.
- `revision-plugin.ts`: provides `EDIT_REVISION`, the counter field read by `revisionOf` and used in the precondition fence. The plugin sees the `updatedAt` stamp written by `markEdited` and adds the `$inc` of the counter.
- `versioning.ts`: provides `preconditionFilter` (builds the `If-Match` fence for the update filter) and `PreconditionFailedError`.
- `src/modules/notes/repository.ts`: the consumer named in the module doc, which gets its translation-port columns from this factory.

## Notes
- `revisionOf` and `sourceOf` are `async` partly so that a malformed id makes `toObjectId` throw as a rejected promise.
- `markEdited` writes `$set: { updatedAt }` with `timestamps: false`, because Mongoose adds no `$set` to an empty update. The write relies on the revision plugin to bump the counter.
- `markEdited` throws only when nothing matched and the fence is non-empty. With no precondition, a miss resolves to a falsy result.
- `sourceOf` builds its projection by name from the `fields` argument. The columns arrive as data, which a generic `TDocument` cannot express.
