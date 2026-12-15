---
source: src/infrastructure/persistence/revision-plugin.ts
source_sha256: e81659470f8813eebbc029329712821f4b0e1914cb8194005080450e3b9826b3
context_sha256: 99f0f6661d9cd91c0e34ed737740f5dea5cd9e2bef8f778eacc4754e2a11686b
generated_at: 2026-12-14T10:53:26.739969+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/revision-plugin.ts

## Purpose
A Mongoose plugin that gives a schema an `editRevision` integer counter and moves it by an atomic `$inc` on every real edit. The counter is the row's version: the `ETag` is derived from it and `If-Match` is compared against it. A counter is used instead of `updatedAt` because a strong validator (RFC 9110 §8.8.1) must change on every change, and two edits in the same millisecond share a timestamp.

## Key elements
- `EDIT_REVISION` (`'editRevision'`): the path holding the counter. It is not named `revision`, because another module already owns a wire field with that name.
- `revisionPlugin(schema)`: the exported plugin.
  - Sets the schema's `versionKey` to `editRevision`, replacing `__v`.
  - Registers a `pre('save')` hook that flags an increment when the document is not new and `updatedAt` is modified.
  - Registers a `pre` hook on `updateOne`, `updateMany` and `findOneAndUpdate` that runs `incrementOnUpdate`.
- `flagIncrement(document)`: ORs Mongoose's `VERSION_INC` bit into the private `document.$__.version` field. This makes the save send `$inc` without a version filter. It throws if Mongoose no longer keeps the flag there.
- `VERSION_INC`: read from `Document` with `Reflect.get` rather than hard-coded.
- `incrementOnUpdate`: query hook. For an object update it merges `$inc: { editRevision: 1 }` into the update. For a pipeline update it appends a `$set` stage of `$add: [{ $ifNull: [...editRevision, 0] }, 1]`.
- `stampsUpdatedAt(update)`: returns true if any `$set` (or `$set` stage) in the update contains `updatedAt`.
- `isRecord`: a small type guard.

## Relationships
- Neighbors that use or follow this plugin's counter: `src/modules/locales/model.ts`, `src/modules/notes/model.ts`, `src/modules/users/model.ts` and `src/modules/webhooks/model.ts`. These are the model files in the graph, and a versioned schema would be where the plugin is applied.
- `tests/integration/persistence/revision.test.ts` is the guard on Mongoose's private versioning internals. It is meant to fail loudly if a Mongoose upgrade moves them.
- The other neighbors (`serialize.ts`, `translatable-columns.ts`, `versioning.ts`, the locales controller and service, `process-boot.test.ts`) are related through the dependency graph. Their specific interactions are not visible in this file.

## Notes
- **Ordering:** Apply the plugin to a schema with `timestamps: true`, after it is constructed. "Is an edit" is decided by whether Mongoose's timestamps hook has already stamped `updatedAt`. Updates with `timestamps: false` (stock mirror, digest, session tokens, password change) are therefore never counted. The options bag is not consulted, because Mongoose keeps that flag private.
- **Hand-stamped edits:** An edit that changes nothing on the row stamps `updatedAt` by hand, and so still moves the counter.
- **No version filter:** `Document#increment()` would set both the increment and the version-filter flags. That would make saves fail when the row moved, so "no `If-Match`, last writer wins" would become an error. The plugin therefore reaches into Mongoose's private versioning state on the document.
- **Hooks:** Document-level `updateOne` and `deleteOne` are not hooked, because only the Model and Query forms are used.
- **Existing rows:** The pipeline form uses `$ifNull` so a row with no counter yet starts from 0.
