---
source: src/infrastructure/persistence/versioning.ts
source_sha256: a091ee082a48d75487a40a106b77557963b911616618082f3ac3ea2e5c34849a
context_sha256: f2eb675f8b0d70d06fda70af841593c54d2619ce6f8ac0faf2f4fec237f93975
generated_at: 2026-12-14T08:02:47.986217+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/versioning.ts

## Purpose
Defines the row "version" and the `If-Match` write precondition built on it. The version is `editRevision`, the counter that `./revision-plugin` increments on every edit. It is used to build `ETag`s on reads and to fence `save()`, `deleteOne()` and query updates on writes. Optimistic concurrency stays out of services: a controller opens a precondition scope, and the repository layer enforces it.

## Key elements
- `Precondition` – `{ id, etags }`. `etags` is a list of quoted tags, or `'any'` for `If-Match: *`.
- `PreconditionFailedError` – thrown when the `If-Match` no longer matches the stored row. The database-error interpreter maps it to 412.
- `versionOf(row)` – reads `editRevision` from a hydrated doc, a lean row, or a wire object that had its version carried. It returns `undefined` if the row has no integer version.
- `carryVersion(source, shaped)` – stores the source's version in a `WeakMap` keyed by the presenter-built object. The counter is not part of the wire shape, so the `ETag` can still be derived afterwards.
- `etagOf(version, digest)` – builds the strong tag `"<version>.<digest>"`.
- `versionOfTag(tag)` – extracts the edit part from a tag. It returns `undefined` for weak tags or tags this API never issued.
- `runWithPrecondition(precondition, work)` – runs `work` inside an `AsyncLocalStorage` scope. With no precondition it just runs `work`.
- `rearmPrecondition()` – resets the scope's `consumed` flag so a retried transaction is checked again.
- `fencedSave(document, write, key?)` – checks the loaded version against the tag, then runs the save with a `$where` fence on the counter. A lost race becomes `PreconditionFailedError`.
- `preconditionFilter(key, path)` – returns a filter for `updateOne`: `{ [path]: { $in: [...] } }`. It returns `{}` when there is no precondition for the row or the precondition is `*`.
- `checkedDelete(document, write)` – the same check and fence for a document `deleteOne()`. A `deletedCount` of 0 becomes `PreconditionFailedError`.
- `isLostRace(error)` – matches Mongoose `DocumentNotFoundError` or `VersionError` by `name`.

## Relationships
- Imports `EDIT_REVISION` from `revision-plugin.ts`, which owns the counter and increments it atomically on every edit.
- Used by the repository layer (`create-repository.ts`), which calls `fencedSave`, `checkedDelete` and `preconditionFilter`.
- Used by `src/infrastructure/http/preconditions.ts` and the update controller, which parse `If-Match` and open the scope via `runWithPrecondition`.
- Used by `src/modules/notes/presenter.ts`, which uses `carryVersion` to keep the version on presented objects.
- `serialize.ts` is likely involved in carrying versions through serialization. The module docs name "a presenter or serializer" as carriers.
- Errors flow to `src/infrastructure/http/errors.ts`, which turns `PreconditionFailedError` into a 412.
- Covered by `tests/unit/infrastructure/persistence/versioning.test.ts` and `tests/integration/persistence/revision.test.ts`.

## Notes
- A write compares only the edit part of the tag. Reads compare the whole tag, which includes the digest. As a result, non-edit writes such as stock or image digest changes do not invalidate an editor's copy. Those writes pass `timestamps: false`.
- Edits that live outside the row (a role, a translation) must bump the version manually.
- A precondition applies only to the row whose id matches `precondition.id`. It is consumed by the first write to that row, so a second save in the same request is unchecked. The `key` argument lets routes that address a row by something other than `_id` (for example a language tag) still match.
- `armed` attaches `$where` to the document and removes it once the write settles. This keeps a later save of the same object from filtering on a stale counter.
- Version `0` also matches rows with no counter (`null`) in `preconditionFilter`. A header with no parseable tags yields an empty `$in`, so nothing matches and the write fails with 412.
- Call `rearmPrecondition()` at the start of transactional work. Otherwise a driver retry after a transient conflict would write unchecked.
