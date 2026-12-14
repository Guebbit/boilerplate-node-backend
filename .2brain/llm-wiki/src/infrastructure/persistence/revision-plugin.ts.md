---
source: src/infrastructure/persistence/revision-plugin.ts
source_sha256: e81659470f8813eebbc029329712821f4b0e1914cb8194005080450e3b9826b3
context_sha256: de16ac1ece5599e293b101eb5a1ccf98acdaa34ca00c7a29653acc4331d23677
generated_at: 2026-12-14T08:01:46.004715+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/revision-plugin.ts

## Purpose
Mongoose plugin that gives a schema an `editRevision` integer counter, which serves as the row's version (the `ETag` is derived from it and `If-Match` is compared against it). The counter moves by an atomic `$inc` on every edit, following the rule "the counter moves wherever `updatedAt` moves". A counter is used instead of `updatedAt` because RFC 9110 §8.8.1 wants a strong validator to change on every change, and two edits in the same millisecond share a timestamp.

## Key elements
- `EDIT_REVISION` (`'editRevision'`): the path holding the counter. It is not named `revision`, because another module already owns a wire field with that name.
- `revisionPlugin(schema)`: the exported plugin. It does three things:
  - Sets the schema's `versionKey` to `editRevision`, replacing `__v`.
  - Registers a `pre('save')` hook that flags an increment when the document is not new and `updatedAt` is modified.
  - Registers a `pre` hook on `updateOne`, `updateMany` and `findOneAndUpdate` that runs `incrementOnUpdate`.
- `flagIncrement(document)`: sets Mongoose's private `$__.version` bit field to include `VERSION_INC`, so the save sends `$inc` without a version filter. It throws if Mongoose no longer keeps the flag there.
- `incrementOnUpdate` (query hook): if the update stamps `updatedAt`, it adds `$inc: { editRevision: 1 }` to an operator-style update. For a pipeline update it appends a `$set` stage that computes `$add: [$ifNull: [$editRevision, 0], 1]`.
- `stampsUpdatedAt(update)`: checks whether any `$set` (or pipeline stage's `$set`) contains `updatedAt`. This is how an edit is told apart from bookkeeping.
- `VERSION_INC`: read from `Document` via `Reflect.get`, so it is not hard-coded.
- `isRecord`: a small type guard.

## Relationships
- `tests/integration/persistence/revision.test.ts` covers the plugin. The source comments say its tests fail loudly if a Mongoose upgrade moves the private version flag.
- The other neighbors (`src/infrastructure/persistence/serialize.ts`, `src/infrastructure/persistence/translatable-columns.ts`, `src/infrastructure/persistence/versioning.ts`, `src/modules/notes/model.ts`, `tests/unit/app/process-boot.test.ts`) are not referenced in the file content, so no interaction is visible here.

## Notes
- Apply the plugin after construction to a schema with `timestamps: true`. The hooks rely on Mongoose's timestamps hook having already stamped `updatedAt` to recognize an edit.
- Writes made with `timestamps: false` (stock mirror, digest, session tokens, password change) do not stamp `updatedAt`, so they do not increment the counter. The query options bag is not consulted, because Mongoose keeps that flag private to the query.
- An edit that changes nothing on the row stamps `updatedAt` by hand and so still moves the counter.
- `Document#increment()` is deliberately avoided. It sets both the increment and version-filter flags, which would make saves fail when the row moved. That would turn "no `If-Match`, last writer wins" into an error.
- Document-level `updateOne` and `deleteOne` are not hooked. Only the Model and Query forms are covered.
- The `@see` reference is `docs/understand/write-methods.md#what-the-tag-is`.
