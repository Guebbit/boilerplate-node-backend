---
source: tests/unit/infrastructure/persistence/create-repository.test.ts
source_sha256: b250bd6d101ebb93b7497291ab3c1e1ad36bbfc3017d9a8a59a78a55758608d0
context_sha256: b7f58ac64f93db7cdd6c8a7909bb8e563739b8acecf5749d5e70fe9234b87c8c
generated_at: 2026-12-14T13:55:48.251260+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/create-repository.test.ts

## Purpose
Unit tests for the pure, DB-free parts of `src/infrastructure/persistence/create-repository.ts`. The main target is `createRepository(...).buildWhere`, which compiles a caller's filter bag into a Mongo query according to a `SearchSpec`. The file also covers `withScope`, the `search()` scope requirement, `UNSCOPED`, `isObjectIdString` and `toStoredId`. The Mongoose model is a stub that is never called.

## Key elements
- `stubModel`: `asStub<Model<FixtureDocument>>({})`, passed to `createRepository` and never queried.
- `identityTransform`: a transform that returns its input unchanged.
- `buildWhereFor(searchable)`: helper that builds a repository from a `SearchSpec` and returns its `buildWhere`.
- `describe('buildWhere — …')` blocks, one per spec kind:
  - **objectIds**: coerces to `Types.ObjectId` after trimming. Absent, empty, or blank values omit the path. Malformed ids throw. Arrays become `$in`, with blank elements dropped. An empty array means no filter.
  - **exact**: matches the trimmed value verbatim, and omits the path when it is blank or absent.
  - **booleans**: only a literal `true` or `false` counts, so `false` is a real filter. The string `'false'` is ignored.
  - **regex**: case-insensitive, with the pattern escaped (`$regex` plus `$options: 'i'`).
  - **arrayRegex**: wraps the pattern in `$elemMatch`.
  - **text**: builds an `$or` across the declared fields. A blank value, or an empty field list, adds no `$or`.
  - **ranges**: numeric `$gte`/`$lte`, with one-sided bounds allowed. Non-numeric bounds are dropped.
  - **dateRanges**: ISO strings become `Date` bounds. Unparseable bounds are dropped.
  - **composition**: several kinds in one spec set their paths independently.
- `withScope`: combines filter and scope as `{ $and: [filter, scope] }` when both are non-empty. If one side is empty, it returns the other side alone.
- `search() scope`: a `@ts-expect-error` test showing that omitting the scope argument does not compile. A second test asserts that `UNSCOPED` is frozen.
- `isObjectIdString`: accepts 24 hex characters in either case. It rejects 12-character strings, non-strings, and objects that merely print as an id.
- `toStoredId`: lower-cases a 24-hex id and leaves anything else as typed (e.g. `'pt-BR'`, UUIDs, `''`).

## Relationships
- Imports `createRepository`, `isObjectIdString`, `toStoredId`, `withScope`, `UNSCOPED` and the `SearchSpec` and `Wire` types from `src/infrastructure/persistence/create-repository.ts`. Those are the units under test.
- Uses `asStub` from `tests/support/stub.ts` (imported as `@tests/stub`) to build the stub model.

## Notes
- Booleans are deliberately stricter than the general "present" check. A pre-decoded boolean is required, so raw query-string values are not treated as filters.
- Malformed ObjectIds throw instead of passing a raw string through to Mongo.
- The `search() scope` test relies on `tsc` type-checking the `@ts-expect-error`. The `withoutScope` arrow is never called.
