---
source: src/infrastructure/persistence/revision-plugin.ts
source_sha256: e81659470f8813eebbc029329712821f4b0e1914cb8194005080450e3b9826b3
context_sha256: 80cfe1cca42ed04845e039e620af396d25e4a0a332715a9d196c26ab52d37b1c
generated_at: 2026-12-29T05:22:03.962134+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/revision-plugin.ts

## Purpose
Mongoose plugin that gives a schema an `editRevision` counter, an integer bumped by an atomic `$inc` on every real edit. The counter is the row's version: the ETag is derived from it and `If-Match` is compared with it. A counter is used instead of `updatedAt` because a strong validator must change on every change, and two edits in the same millisecond share a timestamp but never a counter.

## Key elements
- `EDIT_REVISION` (`'editRevision'`): the path holding the counter. It is not named `revision` because another module already owns a wire field with that name.
- `revisionPlugin(schema)`: the export. It does three things:
  - Sets `versionKey` to `editRevision`, replacing `__v`.
  - Registers a `pre('save')` hook that flags an increment when the document is not new and `updatedAt` is modified.
  - Registers `incrementOnUpdate` as a `pre` hook on `updateOne`, `updateMany` and `findOneAndUpdate`.
- `flagIncrement(document)`: ORs Mongoose's `VERSION_INC` flag into the private `$__.version` bit field. This makes the save send `$inc` without a version filter. It throws if Mongoose no longer keeps the flag there.
- `incrementOnUpdate`: the query hook. If the update stamps `updatedAt`, it adds `$inc: { editRevision: 1 }`. For a pipeline (array) update it appends a `$set` stage that computes `$add: [{ $ifNull: [..., 0] }, 1]`.
- `stampsUpdatedAt(update)`: detects whether any `$set` in the update, or in any pipeline stage, contains `updatedAt`.
- `VERSION_INC`: read from the `Document` class with `Reflect.get`, so it is not hard-coded.

## Relationships
- `tests/integration/persistence/revision.test.ts` is the safety net. It is documented as failing loudly if a Mongoose upgrade moves the private `$__.version` flag.
- The other neighbors (`serialize.ts`, `translatable-columns.ts`, `versioning.ts`, `src/modules/notes/model.ts`) are not referenced in this file's code. The plugin works only through the schema it is applied to.

## Notes
- The rule is that the counter moves wherever `updatedAt` moves. Writes that pass `timestamps: false` (stock mirror, digest, session tokens, password change) get no stamp and therefore no increment.
- The plugin must be applied after construction to a schema with `timestamps: true`. It relies on Mongoose's own timestamps hook having already run, and it does not read the query's options bag.
- An edit that changes nothing on the row stamps `updatedAt` by hand, so it still moves the counter.
- It uses the private `$__.version` flag because `Document#increment()` sets both the increment and the version-filter flags. With both set, a save fails when the row moved, which would break "no `If-Match`, last writer wins".
- Document-level `updateOne` and `deleteOne` are not hooked. Only the Model and Query forms are covered.
