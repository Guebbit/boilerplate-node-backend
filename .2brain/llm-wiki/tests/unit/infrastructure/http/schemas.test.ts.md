---
source: tests/unit/infrastructure/http/schemas.test.ts
source_sha256: 4100185a383b81adab962dd56214b8da16af0afaa4b23c88d94f88c77ed1bc91
context_sha256: bcdd4d2f49f27d51e209426089b876d99fc3a9faef99c1171c6e20b06e19e669
generated_at: 2026-12-24T23:42:25.164116+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/schemas.test.ts

## Purpose
Unit tests for the shared HTTP contract scalars in `@infrastructure/http/schemas`. These schemas are accepted by more than one endpoint. The tests pin their behavior so every endpoint gives the same answer to the same input. Two examples from the file's comments: `?hardDelete=false` must not be read as "present" and delete a record, and an out-of-range `pageSize` must not return 422 on one endpoint and a clamped 200 on another.

## Key elements
- **`hardDeleteSchema` tests**
  - Real booleans pass through unchanged.
  - `undefined`, `''` and `null` parse to `false` (soft delete).
  - `'maybe'`, `'not-a-boolean'`, `1` and `{}` fail, so an uninterpretable value never becomes the destructive option.
- **`optionalBooleanSchema` tests**
  - `'true'`, `'yes'`, `'1'` and `'on'` decode to `true`.
  - `'false'`, `'no'`, `'0'` and `'off'` decode to `false`.
  - `undefined`, `''` and `null` stay `undefined`.
  - An unrecognised word such as `'garbage'` fails instead of becoming a default.
- **`pageSchema` / `pageSizeSchema` tests**
  - Query-string text such as `'3'` and `'25'` is coerced to numbers.
  - Absent values (`undefined`, `''`, `null`) stay `undefined`.
  - Pages `0`, `-1`, `'abc'` and `1.5` are rejected.
  - A page size of `101` is rejected and `100` is accepted. A comment ties this to a declared `maximum: 100`.
- **`paginationSchema` tests**
  - `{ page: '2', pageSize: '5' }` parses to `{ page: 2, pageSize: 5 }`.
  - An invalid `pageSize` of `'500'` produces a failure whose first issue path is `['pageSize']`.

## Relationships
- It imports `hardDeleteSchema`, `optionalBooleanSchema`, `pageSchema`, `pageSizeSchema` and `paginationSchema` from `src/infrastructure/http/schemas.ts`, via the `@infrastructure/http/schemas` alias. That file is the only module under test.
- The comments mention collaborators that this file does not import or test: `readInput` decodes URL string spellings before `hardDeleteSchema` runs, and `normalizePagination` is the single authority on pagination defaults.

## Notes
- `hardDeleteSchema` expects `readInput` to have already decoded booleans. The tests only cover real booleans and absent values. A string such as `'maybe'` is rejected.
- Absent values behave differently by schema. `hardDeleteSchema` defaults to `false`, while `optionalBooleanSchema`, `pageSchema` and `pageSizeSchema` return `undefined`. Pagination defaults are deliberately left out of these schemas.
- Invalid input is tested only through `safeParse(...).success`, and `paginationSchema` additionally through the issue path. The tests do not assert HTTP status codes. The "422" wording comes only from a test title and the file header.
