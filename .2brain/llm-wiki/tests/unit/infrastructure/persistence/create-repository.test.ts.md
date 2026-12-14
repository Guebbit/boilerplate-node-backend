---
source: tests/unit/infrastructure/persistence/create-repository.test.ts
source_sha256: b250bd6d101ebb93b7497291ab3c1e1ad36bbfc3017d9a8a59a78a55758608d0
context_sha256: b7f58ac64f93db7cdd6c8a7909bb8e563739b8acecf5749d5e70fe9234b87c8c
generated_at: 2026-12-14T09:11:57.930299+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/create-repository.test.ts

## Purpose
Unit tests for `createRepository(...).buildWhere`, the compiler that turns a caller's filter bag plus a `SearchSpec` into a Mongo query. It also covers `withScope`, the `search()` scope requirement, `UNSCOPED`, and the id helpers `isObjectIdString` and `toStoredId`. Everything runs without a database: the Mongoose model is a stub that is never called.

## Key elements
- `stubModel` / `identityTransform` / `buildWhereFor(searchable)` — test helpers. `buildWhereFor` builds a repository from a given `SearchSpec` and returns its `buildWhere`.
- `buildWhere` suites, one per spec kind:
  - **objectIds**: trims, coerces to `Types.ObjectId`, omits the path when the value is absent, empty or blank, and throws on a malformed id. Arrays become `$in`, with blank elements dropped and an empty array treated as no filter.
  - **exact**: matches the trimmed value verbatim.
  - **booleans**: an explicit `false` is still a filter. Only literal booleans count, so the string `'false'` is ignored.
  - **regex**: a case-insensitive, escaped `$regex`.
  - **arrayRegex**: the escaped pattern wrapped in `$elemMatch`.
  - **text**: an `$or` across the declared fields. An empty field list never adds `$or`.
  - **ranges**: `$gte`/`$lte` bounds, either side alone, and non-numeric bounds dropped.
  - **dateRanges**: ISO strings become `Date`s, and unparseable bounds are dropped.
  - **composition**: several kinds in one spec don't overwrite each other.
- `withScope` — merges filter and scope into `$and` when both are non-empty (e.g. both carrying `$or`). Otherwise it returns whichever one is non-empty.
- `search() scope` — uses `@ts-expect-error` to assert that calling `search` without a scope is a compile error. It also asserts that `UNSCOPED` is frozen.
- `isObjectIdString` — true only for 24-hex strings in either case. It rejects 12-character strings, non-strings (including objects that merely print as an id) and wrong lengths.
- `toStoredId` — lower-cases a 24-hex id and returns anything else unchanged.

## Relationships
- Imports `createRepository`, `isObjectIdString`, `toStoredId`, `withScope`, `UNSCOPED` and the `SearchSpec` and `Wire` types from `src/infrastructure/persistence/create-repository.ts`, which is the code under test.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to build the typed, never-called model stub.

## Notes
- The scope test passes at runtime without calling `search`. Its assertion is the compile-time `@ts-expect-error`, so it only protects anything when `tsc` type-checks the tests.
- The boolean test comment says the type check is deliberately stricter than `isPresent`. Raw query-string values must be decoded before they reach `buildWhere`.
