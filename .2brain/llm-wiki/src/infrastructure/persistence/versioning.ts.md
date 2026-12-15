---
source: src/infrastructure/persistence/versioning.ts
source_sha256: a091ee082a48d75487a40a106b77557963b911616618082f3ac3ea2e5c34849a
context_sha256: dcddfac6a9bf50d0d15228daf1507909043d20ae8dc6b4b7d56ea671af79428c
generated_at: 2026-12-14T10:54:29.279611+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/versioning.ts

## Purpose
Defines the version of a stored row and the write precondition that reads it. The version is `editRevision`, the integer counter that `./revision-plugin` bumps with an atomic `$inc` on every edit. It backs `ETag` / `If-Match` optimistic concurrency: reads emit an ETag, and writes check the caller's `If-Match` against the row and fence the write so a lost race becomes a 412 rather than an overwrite.

## Key elements
- **`Precondition`**: `{ id, etags }`, where `etags` is a list of quoted tags or `'any'` (for `If-Match: *`).
- **`PreconditionFailedError`**: thrown when `If-Match` no longer describes the stored row. The database-error interpreter maps it to 412.
- **`runWithPrecondition(precondition, work)`**: opens an `AsyncLocalStorage` scope holding the precondition and a `consumed` flag. With no precondition, `work` runs untouched.
- **`rearmPrecondition()`**: resets `consumed` so a retried transaction (`withTransaction`) is checked again.
- **`versionOf(row)`**: reads the version from a hydrated doc, a lean row, or a wire object that has been carried to. Returns `undefined` if there is none.
- **`carryVersion(source, shaped)`**: stores the source's version in a `WeakMap` keyed on a presenter-built object, so an ETag can still be derived after reshaping.
- **`etagOf(version, digest)`**: builds the strong tag `"<version>.<digest>"`.
- **`versionOfTag(tag)`**: parses the edit part of a tag. Weak tags and tags this API never issued return `undefined`.
- **`fencedSave(document, write, key?)`**: checks and fences a `save()`. `key` defaults to `String(document._id)`.
- **`preconditionFilter(key, path)`**: builds the filter for query updates such as `updateOne`: `{ [path]: { $in: versions } }`. It returns `{}` when there is no precondition for this row or the header is `*`.
- **`checkedDelete(document, write)`**: the same check and fence for a document `deleteOne()`. It throws if `deletedCount` is 0.
- **`isLostRace(error)`**: true for Mongoose `DocumentNotFoundError` or `VersionError`, matched by name.
- **`DeleteOutcome`**: `{ deletedCount }`.

## Relationships
- Imports `EDIT_REVISION` from `./revision-plugin`, which owns the counter this file reads.
- `PreconditionFailedError` is turned into a 412 by the database-error interpreter. The header says this lives in the http error layer, but the file does not name the module.
- Per the header, the controller opens the precondition scope (id + tags) and the repository's save and delete meet it. This points to `create-repository.ts` and `src/infrastructure/http/preconditions.ts`, but the file does not import them.
- Neighbours such as the locales and account services appear to use these helpers (for example `rearmPrecondition` in transactional work, and a key other than `_id` for languages, which are addressed by tag). That usage is not visible in this file.

## Notes
- The tag has two parts. Reads compare the whole tag, so a 304 is always safe. Writes compare only the edit part, so a digest-only change (e.g. a sale) does not refuse an editor's open form. The registered difference is `if-match-edit-version`.
- `editRevision` is used instead of `updatedAt` (two edits in one millisecond share it) and Mongoose `__v` (it moves only on array changes).
- Writes that are not edits (stock mirror, image digest, session tokens, password change, the reaper's warning) pass `timestamps: false` so they do not invalidate an editor's copy. Edits that live outside the row (a role, a translation) must bump the counter by hand.
- Each precondition is single-use. The first write to the matching row consumes it, and a second save of the same row in one request goes unchecked.
- The fence works through Mongoose `Document#$where`. It is removed after the write settles, since Mongoose would otherwise keep filtering on a stale counter. A row with no counter is matched with `null`.
- `preconditionFilter` with version `0` also matches rows with no counter. A header that yields no parseable version gives an empty `$in`, so nothing matches and the write is a 412.
- With `If-Match: *`, `accepts` always returns true, so the row only has to exist.
- The module relies on `$where` being applied to document deletes. The comment ties this to Mongoose 9.9.5.
