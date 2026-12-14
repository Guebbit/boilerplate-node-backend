---
source: tests/unit/infrastructure/http/schemas.test.ts
source_sha256: 5a48d06ba10c395b5960b5bf9f56da3d818f313d62ab8b51b84da8ef598ecd37
context_sha256: bcdd4d2f49f27d51e209426089b876d99fc3a9faef99c1171c6e20b06e19e669
generated_at: 2026-12-14T09:08:48.408349+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/schemas.test.ts

## Purpose
Unit tests for the shared HTTP contract scalars in `@infrastructure/http/schemas`. These schemas exist so every endpoint answers the same question the same way, for example so `?hardDelete=false` never deletes a record, and so an out-of-range `pageSize` gets the same rejection everywhere instead of a 422 on one endpoint and a clamped 200 on another.

## Key elements
- **`hardDeleteSchema` tests**
  - Accepts real booleans and returns them unchanged.
  - A decoded `false` stays `false`.
  - Absent values (`undefined`, `''`, `null`) parse to `false`, meaning soft delete.
  - Uninterpretable values (`'maybe'`, `'not-a-boolean'`, `1`, `{}`) are rejected, so they never silently become the destructive option.
- **`optionalBooleanSchema` tests**
  - Decodes `true`, `yes`, `1` and `on` to `true`.
  - Decodes `false`, `no`, `0` and `off` to `false`.
  - Absent values parse to `undefined`.
  - An unrecognised word such as `'garbage'` fails instead of being coerced to a default.
- **`pageSchema` / `pageSizeSchema` tests**
  - Coerce query-string text (`'3'` becomes `3`, `'25'` becomes `25`).
  - Absent values stay `undefined`.
  - `pageSchema` rejects `0`, `-1`, `'abc'` and the fractional `1.5`.
  - `pageSizeSchema` rejects `101` and accepts `100`.
- **`paginationSchema` tests**
  - Parses `{ page, pageSize }` together into numbers.
  - On failure, the first issue's `path` identifies the offending field (`['pageSize']`).

## Relationships
- Imports `hardDeleteSchema`, `optionalBooleanSchema`, `pageSchema`, `pageSizeSchema` and `paginationSchema` from `src/infrastructure/http/schemas.ts` (via the `@infrastructure/http/schemas` alias). That module is the only unit under test.
- The comments refer to collaborators outside this file's imports: `readInput`, which decodes URL string spellings before `hardDeleteSchema` runs, and `normalizePagination`, which owns the pagination defaults. The tests do not call either.

## Notes
- The absent-value behaviour differs by schema. `hardDeleteSchema` turns absence into `false`. `optionalBooleanSchema`, `pageSchema` and `pageSizeSchema` leave it `undefined`. Pagination defaults are deliberately not set here.
- `hardDeleteSchema` expects input already decoded by `readInput`, so it is tested with real booleans rather than string spellings such as `'true'`. `optionalBooleanSchema` does accept the string vocabulary.
- The page size maximum of 100 is described in a comment as matching what `openapi.yaml` declares.
- Tests use `it.each` for value tables. The suite relies on Jest-style globals (`describe`, `it`, `expect`) with no imports.
