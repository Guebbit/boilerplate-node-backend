---
source: tests/unit/infrastructure/persistence/versioning.test.ts
source_sha256: bdab208009f5f49fb3a6af16c2d015055228789e4af460dc3a697187c72f9f28
context_sha256: 1ab81027077e519e7b559a045e7573bbfa32bc8a490ecaae6e2da64a0182e03b
generated_at: 2026-12-14T09:12:59.961217+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/versioning.test.ts

## Purpose
Unit tests for `@infrastructure/persistence/versioning`, which defines a row's version (an `editRevision` counter) and the precondition (an `If-Match`-style entity-tag check) a write is validated against. Tests use hand-built plain documents rather than Mongoose, because the subject is the accept/refuse/fence decision, not the ORM.

## Key elements
- **Fixtures**: `REVISION = 7`, `DIGEST`, `loaded()` (document with `editRevision`), `unversioned()` (no counter), `on(...etags)` (precondition on `row-1`), and `filterOn()` (runs `preconditionFilter` inside a precondition).
- **`versionOf`**: reads `editRevision` (including `0`). Returns `undefined` for `updatedAt`, non-objects, missing, string, fractional, or `NaN` counters.
- **`carryVersion`**: lets a reshaped object report the source row's version without adding a property to the object (`toEqual` still matches the plain shape). It survives repeated reshaping, and does nothing when the source is unversioned.
- **`etagOf` / `versionOfTag`**: `etagOf(7, 'abc123')` gives `"7.abc123"`. `versionOfTag` reads the edit part back. It rejects weak (`W/`), counter-only, non-numeric, unquoted, and malformed tags.
- **`fencedSave`**: runs the write inside a precondition scope.
  - Passes through when no precondition is open or the precondition names another row.
  - On a matching tag, sets a `$where` fence of `{ editRevision: <loaded> }` on the document while the write runs, then removes it, whether the write succeeded or failed.
  - An unversioned row is fenced on `null`.
  - Any one of several tags may match. Only the edit part is compared, so a stale digest still writes.
  - A stale tag, a weak tag, or an unversioned row with a non-`*` header throws `PreconditionFailedError` without writing. `*` (`etags: 'any'`) allows an unversioned row.
  - Mongoose `DocumentNotFoundError` and `VersionError` become `PreconditionFailedError`. Other errors pass through unchanged.
  - Only the first save in a precondition scope is checked.
- **`checkedDelete`**: same precondition check and `$where` fence for deletes. It refuses stale tags without deleting. It throws `PreconditionFailedError` when the fenced delete reports `deletedCount: 0` under a precondition, but not when no precondition was sent.
- **`preconditionFilter(key, field)`**: builds a query filter.
  - Several tags give `{ editRevision: { $in: [...] } }`.
  - Version `0` also matches `null`.
  - A header with no version of ours matches nothing (`$in: []`).
  - It returns `{}` for `*`, no precondition, or another row's key.
  - Only the first call per precondition produces a filter.

## Relationships
Tests the exports of `src/infrastructure/persistence/versioning.ts` (`carryVersion`, `checkedDelete`, `etagOf`, `versionOfTag`, `fencedSave`, `PreconditionFailedError`, `preconditionFilter`, `runWithPrecondition`, `versionOf`, and the `Precondition` type). It imports them through the `@infrastructure` alias.

## Notes
- `runWithPrecondition` supplies the ambient precondition. The tests treat it as async-scoped, wrapping each call in it, and the "used up by its first call" behavior applies to both `fencedSave` and `preconditionFilter`.
- The `$where` fence is only observable while the write runs, so tests capture it inside the write callback.
