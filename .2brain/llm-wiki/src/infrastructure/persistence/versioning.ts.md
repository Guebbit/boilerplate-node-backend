---
source: src/infrastructure/persistence/versioning.ts
source_sha256: d42ea0b248e15b2fcc49cc4cf4cd13ac2a40902d2190990dbf3442c86e0cc729
context_sha256: f2eb675f8b0d70d06fda70af841593c54d2619ce6f8ac0faf2f4fec237f93975
generated_at: 2026-12-29T05:22:23.200207+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/versioning.ts

## Purpose
Defines the version of a stored row and the write precondition that reads it. The version is `editRevision`, the integer counter that `./revision-plugin` bumps with an atomic `$inc` on every edit. It is not `updatedAt` or Mongoose's `__v`. This file turns that counter into an `ETag`, parses `If-Match`, and fences `save()`, query updates and deletes so a stale write fails with a 412.

## Key elements
- **`Precondition`** is `{ id, etags }`. `etags` is a list of quoted tags, or `'any'` for `If-Match: *`.
- **`PreconditionFailedError`** is raised when `If-Match` no longer matches the stored row. The database-error interpreter maps it to 412.
- **`versionOf(row)`** reads `editRevision` from a hydrated document, a lean row or a wire object that carries a version. It returns `undefined` if there is none.
- **`carryVersion(source, shaped)`** copies a row's version onto a presenter-built object through a module-level `WeakMap`. This lets the `ETag` still be derived after reshaping.
- **`etagOf(version, digest)`** builds the strong tag `"<version>.<digest>"`. An empty digest is used for a tag that is a field of the body itself.
- **`versionOfTag(tag)`** extracts the edit part of a tag. It returns `undefined` for weak tags or tags this API never sent.
- **`runWithPrecondition(precondition, work)`** opens an `AsyncLocalStorage` scope for the request. With no precondition it just runs `work`.
- **`rearmPrecondition()`** makes the scope checkable again. Transactional work calls it at the start so driver retries are checked too.
- **`isLostRace(error)`** matches a `DocumentNotFoundError` or `VersionError` by name.
- **`fencedSave(document, write, key?)`** checks a `save()` against the open precondition, then fences it with `Document#$where` on the loaded counter. A lost race becomes `PreconditionFailedError`. `key` defaults to `String(document._id)`.
- **`preconditionFilter(key, path)`** returns a filter for query updates such as `updateOne`. It is `{ [path]: { $in: versions } }`, or `{}` if there is no precondition or it is `*`.
- **`DeleteOutcome`** is `{ deletedCount }`, the result of a document `deleteOne()`.
- **`checkedDelete(document, write)`** is the delete counterpart of `fencedSave`. It checks and fences a document delete.
- Not exported: `takePrecondition` (consumes the scope), `accepts` (the version comparison) and `armed` (sets and removes `$where`).

## Relationships
- Imports `EDIT_REVISION` from `./revision-plugin`, which maintains the counter this file reads.
- The neighbor modules `create-repository.ts` (repository `save`/`deleteOne`), `http/preconditions.ts` (header parsing), `http/errors.ts` (412 mapping), `presenter.ts`, `serialize.ts` and `services/crud.ts` are the likely callers. The visible part of this file shows no direct imports of them, so these roles are inferred from the doc comments.
- The tests are `tests/unit/infrastructure/persistence/versioning.test.ts` and `tests/integration/persistence/revision.test.ts`.

## Notes
- **Edit part only.** Writes compare only the edit part of the tag. The digest matters for reads and 304s, so a non-edit change such as a stock mirror never refuses an editor's open form. Writes that are not edits pass `timestamps: false` so they leave the version alone.
- **One check per request.** The precondition is consumed by the first write to the matching row id. A second save of the same row in the same request is unchecked, unless `rearmPrecondition()` is called.
- **Fence cleanup.** `$where` is removed after the write settles, so a second save of the same object does not filter on a stale counter.
- **Legacy rows.** A `null` filter matches a row with no counter. Version `0` in `preconditionFilter` also matches a missing counter. A header with no parseable version gives an empty `$in`, which matches nothing and so yields a 412.
- **Keys.** The `key` is the route's id, normally `_id`. A language, for example, is addressed by its tag.
- **No precondition.** If there is no precondition, or it is about another row, writes run as before.
