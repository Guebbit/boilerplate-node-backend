---
source: tests/unit/infrastructure/http/schemas.test.ts
source_sha256: 5a48d06ba10c395b5960b5bf9f56da3d818f313d62ab8b51b84da8ef598ecd37
context_sha256: bcdd4d2f49f27d51e209426089b876d99fc3a9faef99c1171c6e20b06e19e669
generated_at: 2026-12-14T13:52:02.836187+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/schemas.test.ts

## Purpose
Unit tests for the shared HTTP contract scalars in `@infrastructure/http/schemas`. These are the values more than one endpoint accepts. The tests make sure every endpoint gives the same answer for the same input. They guard against two failure modes. In one, `?hardDelete=false` is read as presence and permanently deletes a record. In the other, a per-controller `pageSize` bound makes one endpoint return 422 and the next return a clamped 200.

## Key elements
- **`hardDeleteSchema` tests**
  - Accepts real booleans and returns them unchanged. A decoded `false` stays `false`.
  - Reads `undefined`, `''` and `null` as `false` (soft delete).
  - Rejects uninterpretable values (`'maybe'`, `'not-a-boolean'`, `1`, `{}`), so they never silently become the destructive option.
- **`optionalBooleanSchema` tests**
  - Decodes `'true'`, `'yes'`, `'1'`, `'on'` to `true`.
  - Decodes `'false'`, `'no'`, `'0'`, `'off'` to `false`.
  - Leaves `undefined`, `''` and `null` as `undefined`.
  - Rejects unrecognised words such as `'garbage'` instead of coercing them to a default.
- **`pageSchema` / `pageSizeSchema` tests**
  - Coerce query-string text (`'3'` becomes `3`, `'25'` becomes `25`).
  - Leave absent values `undefined`.
  - Reject `0`, `-1`, `'abc'` and fractional pages (`1.5`).
  - Reject a page size of 101 and accept 100. The test comment says this matches a declared `maximum: 100`.
- **`paginationSchema` tests**
  - Parses `{ page, pageSize }` together into numbers.
  - Reports the offending field in `issues[0].path`. For example, `pageSize: '500'` gives `['pageSize']`.

## Relationships
- Imports `hardDeleteSchema`, `optionalBooleanSchema`, `pageSchema`, `pageSizeSchema` and `paginationSchema` from `src/infrastructure/http/schemas.ts`, which is the only module under test.

## Notes
- `hardDeleteSchema` expects `readInput` to have already decoded string booleans. The tests feed it real booleans or non-boolean junk, not `'false'` strings.
- Absent pagination values stay `undefined` on purpose. The test comments say `normalizePagination` is the single authority on defaults, so a second set in the schema could only be overwritten.
