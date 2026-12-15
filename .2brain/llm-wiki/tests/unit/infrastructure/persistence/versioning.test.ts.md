---
source: tests/unit/infrastructure/persistence/versioning.test.ts
source_sha256: bdab208009f5f49fb3a6af16c2d015055228789e4af460dc3a697187c72f9f28
context_sha256: 1ab81027077e519e7b559a045e7573bbfa32bc8a490ecaae6e2da64a0182e03b
generated_at: 2026-12-14T13:56:56.567265+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/versioning.test.ts

## Purpose
Unit tests for `@infrastructure/persistence/versioning`, which defines a row's version (an `editRevision` counter) and the precondition (an `If-Match`-style etag check) a write is checked against. The tests use hand-built plain-object documents and mock write functions, so they test the accept/refuse/fence decision rather than Mongoose.

## Key elements
- **Fixtures**: `REVISION = 7` and `DIGEST = 'abc123'`. `loaded()` builds a document with an `editRevision`. `unversioned()` builds one with no counter. `on(...etags)` builds a `Precondition` for `row-1`.
- **`versionOf`**: reads `editRevision` and returns `undefined` for `updatedAt`, non-objects, and non-integer or non-numeric counters. `0` is a valid version.
- **`carryVersion`**: lets a reshaped object report the source row's version without changing its wire shape. The version survives a second reshaping. It does nothing when the source has no version.
- **`etagOf` / `versionOfTag`**: `etagOf(7, 'abc123')` gives `"7.abc123"` (quoted, strong). `versionOfTag` reads the edit part back and returns `undefined` for weak tags, malformed tags, and unquoted tags.
- **`fencedSave`**:
  - It runs the write untouched when no precondition is open or the precondition names another row.
  - On a match it sets `$where: { editRevision }` on the document while the write runs, and removes it afterwards, whether the write succeeded or failed.
  - A row with no counter is fenced on `editRevision: null`.
  - Any of several tags can match. Only the edit part of a tag is compared, not the digest.
  - It throws `PreconditionFailedError` without writing for a stale tag, a weak tag, or an unversioned row, unless the header was `*` (`etags: 'any'`).
  - Mongoose `DocumentNotFoundError` and `VersionError` are converted to `PreconditionFailedError`. Other errors pass through unchanged.
  - Only the first save under a precondition is checked.
- **`checkedDelete`**: has the same stale-tag refusal and the same `$where` fence. It throws `PreconditionFailedError` if the write reports `deletedCount: 0` under a precondition. With no precondition, a zero count is not treated as a conflict.
- **`preconditionFilter`** (tested through the local `filterOn` helper): builds a Mongo filter.
  - `$in` lists the versions from the tags.
  - Version `0` also matches `null`.
  - A header with no usable tag gives `$in: []`.
  - `*`, no precondition, or a precondition for another row gives `{}`.
  - The precondition is consumed by its first call.

## Relationships
Imports everything under test from `src/infrastructure/persistence/versioning.ts` (via the `@infrastructure` alias): `carryVersion`, `checkedDelete`, `etagOf`, `versionOfTag`, `fencedSave`, `PreconditionFailedError`, `preconditionFilter`, `runWithPrecondition`, `versionOf` and the `Precondition` type.

## Notes
- The precondition is ambient. Tests open it with `runWithPrecondition(precondition, fn)`, and `fencedSave`, `checkedDelete` and `preconditionFilter` read it from that scope.
- The precondition is single-use. Both `fencedSave` and `preconditionFilter` consume it on first use, so a later save in the same scope is unchecked.
- To see the fence, tests read `$where` with `Reflect.get(document, '$where')` from inside the mock write, since it is gone once the write settles.
