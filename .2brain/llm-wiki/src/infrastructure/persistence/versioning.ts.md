---
source: src/infrastructure/persistence/versioning.ts
source_sha256: d42ea0b248e15b2fcc49cc4cf4cd13ac2a40902d2190990dbf3442c86e0cc729
context_sha256: 9b2bc3a31c362cdeec748eae624759c88160d979ddb4e12cd259d512f69811d1
generated_at: 2026-12-29T06:11:19.484551+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/versioning.ts

## Purpose
Defines the version of a stored row and the `If-Match` write precondition that reads it. The version is `editRevision`, the integer counter that `./revision-plugin` moves with an atomic `$inc` on every edit. A request's precondition is carried in an `AsyncLocalStorage` scope. Repository writes check and fence against that scope, so a stale `If-Match` becomes a `PreconditionFailedError` (HTTP 412) rather than an overwrite.

## Key elements
- **`Precondition`**: `{ id, etags }`. `id` is the route's `:id`. `etags` is a list of quoted tags, or `'any'` for `If-Match: *`.
- **`PreconditionFailedError`**: thrown when the tag no longer matches the stored row. The database-error interpreter maps it to 412.
- **`runWithPrecondition(precondition, work)`**: opens the scope around `work`. With no precondition it just runs `work`.
- **`rearmPrecondition()`**: marks the open precondition as unconsumed again. Call it at the start of transactional work, so that a retry by `withTransaction` after a transient conflict is checked again instead of writing unchecked.
- **`carryVersion(source, shaped)`**: stores a row's version in a `WeakMap`, keyed by the presenter-built wire object. The counter is not part of the wire shape, so the `ETag` can still be derived after reshaping.
- **`versionOf(row)`**: reads the version from a hydrated document, a lean row, or a carried wire object. It returns `undefined` if the row has no integer version.
- **`etagOf(version, digest)`**: builds the strong tag `"<version>.<digest>"`. An empty digest is for a tag that is a field of its own body.
- **`versionOfTag(tag)`**: parses the edit part of a tag. It returns `undefined` for weak tags or tags this API never sent.
- **`isLostRace(error)`**: true for Mongoose `DocumentNotFoundError` or `VersionError`, matched by name.
- **`fencedSave(document, write, key?)`**:
  - Consumes the precondition for this row, with `key` defaulting to `String(document._id)`.
  - Rejects with `PreconditionFailedError` if the loaded version is not accepted.
  - Otherwise runs the save with a `$where` fence on the counter.
  - Converts lost-race errors into `PreconditionFailedError`.
  - With no matching precondition, `write` runs unchanged.
- **`preconditionFilter(key, path)`**: returns a filter for query updates (`updateOne`), `{ [path]: { $in: versions } }`. It returns `{}` when there is no precondition for the row or the precondition is `*`. Version `0` also matches rows with no counter. A header with no parseable version yields an empty `$in`, so the write gets a 412.
- **`DeleteOutcome`** and **`checkedDelete(document, write)`**: the same check and `$where` fence for a document `deleteOne()`. The file contents shown here are cut off before the end of this function.

Internal helpers:
- `scopeStorage`: the `AsyncLocalStorage` holding the precondition and its `consumed` flag.
- `takePrecondition(key)`: returns and consumes the precondition if it is about this row and unconsumed.
- `accepts`: checks whether any sent tag's edit part equals the current version, or the precondition is `any`.
- `armed`: sets `$where` on the document for the write, then removes it once the write settles.

## Relationships
- **`./revision-plugin`**: supplies `EDIT_REVISION`, the counter field this file reads and fences on.
- **`create-repository.ts`, `locales/repository.ts`**: repositories that call the fenced write helpers.
- **`http/preconditions.ts`**: handles the HTTP side. Controllers open the scope with `runWithPrecondition` using the parsed header.
- **`http/errors.ts`**: the database-error interpreter turns `PreconditionFailedError` into 412.
- **`serialize.ts`, presenters**: reshape rows into wire objects and use `carryVersion` and `versionOf` to keep the version for the ETag.
- **`two-factor-enrollment.ts` and `two-factor-concurrency.test.ts`**: account services and their concurrency test. The file itself does not show how they use it.
- **`locales/services/*`, `locales/model.ts`**: locale services where a row is addressed by its language tag. This is why `fencedSave` takes a `key` argument.

## Notes
- The version is neither `updatedAt` (two edits in one millisecond share it) nor Mongoose's `__v` (which moves only when an array changes).
- Writes that are not edits (stock mirror, image digest, session tokens, password change, the reaper's warning) pass `timestamps: false`, so they do not invalidate an editor's copy. An edit that lives outside the row (a role, a translation) moves the counter by hand.
- Reads compare the whole tag, digest included, so a 304 is always safe. Writes compare only the edit part. The one registered difference is `if-match-edit-version`.
- A precondition is consumed by the first write to its row in a request. A second save of the same row in the same request runs unchecked, because its version is one the caller never saw.
- `armed` removes `$where` after the write, because Mongoose keeps it on the document.
