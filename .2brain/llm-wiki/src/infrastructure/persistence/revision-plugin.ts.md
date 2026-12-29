---
source: src/infrastructure/persistence/revision-plugin.ts
source_sha256: e81659470f8813eebbc029329712821f4b0e1914cb8194005080450e3b9826b3
context_sha256: ad9871c7b3574f035d0bfc94090a9de8759d8542742c6e9095f8bd45e99c5bac
generated_at: 2026-12-29T06:10:57.166420+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/revision-plugin.ts

## Purpose
Mongoose plugin that gives a versioned schema an `editRevision` integer counter, which moves by an atomic `$inc` on every editor edit. The counter is the row's version: the `ETag` is derived from it and `If-Match` is compared against it. A counter is used instead of `updatedAt` because RFC 9110 §8.8.1 wants a strong validator to change on every change, and two edits in the same millisecond share a timestamp but never a counter.

## Key elements
- `EDIT_REVISION` (`'editRevision'`): the path that holds the counter. It is not called `revision`, because another module already owns a wire field with that name.
- `revisionPlugin(schema)`: the exported plugin.
  - Sets the schema's `versionKey` to `editRevision`, which replaces `__v`.
  - Adds a `pre('save')` hook that flags an increment when the document is not new and `updatedAt` is modified.
  - Adds a `pre` hook on `updateOne`, `updateMany` and `findOneAndUpdate` that runs `incrementOnUpdate`.
- `flagIncrement(document)`: sets Mongoose's `VERSION_INC` bit in the private `$__.version` field. Mongoose then sends `$inc` without a version filter, so a save with no `If-Match` is still last-writer-wins. It throws if Mongoose no longer keeps the flag where this expects it.
- `incrementOnUpdate`: query hook that adds `$inc: { editRevision: 1 }` to an update. For a pipeline update it appends a `$set` stage that uses `$add` and `$ifNull`, so a row with no counter yet counts from 0.
- `stampsUpdatedAt(update)`: checks whether the update's `$set` (or any pipeline stage's `$set`) contains `updatedAt`. This is how the hook tells an edit from bookkeeping.
- `VERSION_INC`: read from `Document` with `Reflect.get`, not hard-coded.

## Relationships
- `tests/integration/persistence/revision.test.ts` is named in the file as the guard that fails loudly if a Mongoose upgrade moves the private `$__.version` flag.
- The remaining neighbors are not referenced in this file's content. Their link is the graph. The `model.ts` files of locales, notes, users and webhooks are the likely places where the plugin is applied. `versioning.ts`, `serialize.ts` and `translatable-columns.ts` sit alongside it in persistence. `repository.ts`, `services/entries.ts` and `update-locale-entries.ts` are the write path.
- The module doc points to `docs/understand/write-methods.md#what-the-tag-is`.

## Notes
- The rule is that the counter moves wherever `updatedAt` moves. Writes that pass `timestamps: false` (stock mirror, digest, session tokens, password change) get no stamp, so they get no increment. An edit that changes nothing on the row stamps `updatedAt` by hand and still moves the counter.
- Apply the plugin after construction, to a schema with `timestamps: true`. The hooks rely on Mongoose's own timestamps hook having already run.
- The options bag is not consulted for `timestamps: false`, because Mongoose keeps that flag private to the query.
- Only the Model and Query forms of update are hooked. Document `updateOne` and `deleteOne` are not.
- The save path relies on the private `$__.version` bit field, because `Document#increment()` would also add a version filter and make saves fail when the row moved.
