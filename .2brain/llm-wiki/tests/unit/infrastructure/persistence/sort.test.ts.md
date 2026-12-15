---
source: tests/unit/infrastructure/persistence/sort.test.ts
source_sha256: 0ea1f045997d5f218d4077ae03a1daaf86a083920df4f23ba99c776fb5dd5010
context_sha256: 231bde0e0bc6c95446a96d8361b693e27ab15e66f39c0dffeff0a19f8aa3e1da
generated_at: 2026-12-14T13:56:47.754717+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/sort.test.ts

## Purpose
Unit tests for the repository half of the `sort` grammar. They check that `resolveSort` turns an already contract-validated token array into a Mongo sort through a per-collection whitelist. They also cover the helpers around it: tiebreaking, filter-bag extraction and collation selection. Splitting a CSV query value into tokens belongs to the transport layer (`parseFormCsvList`, tested in `request.test.ts`), not here. The file points to `docs/reference/sorting.md#the-rule`.

## Key elements
- **`sortable`**: a test whitelist mapping wire fields to columns (`price`→`price`, `title`→`titleColumn`, `createdAt`→`createdAt`).
- **`withTiebreaker`**: appends `_id: -1` to a sort that doesn't name `_id`. A sort that already names `_id` is returned unchanged, direction included.
- **`resolveSort`**:
  - A leading `-` means descending. Otherwise the sort is ascending.
  - Output keys are mapped to columns and keep the caller's order.
  - The result is always closed with `_id: -1`.
  - The first mention of a field wins.
  - Non-string entries and fields outside the whitelist are ignored.
  - Prototype names (`constructor`, `__proto__`, `toString`) don't resolve.
  - It returns `undefined` when nothing survives, when the input is `undefined`, when no whitelist is given, or when the input is a bare string such as `'-price,title'`.
- **`sortOf`**: reads the `sort` key off a filter bag and resolves it through the whitelist. It returns `undefined` if the bag has no sort.
- **`schema`**: a real Mongoose `Schema` with a free-text `name`, an enum text `kind`, a date `at` and a number `amount`. `_id` is Mongoose's own.
- **`sortCollation`**: returns `SORT_COLLATION` when any sorted path is free text, even if it comes after an enum path. It returns `undefined` for these cases:
  - enum-only text
  - date, number or `_id`-only sorts
  - paths missing from the schema
  - no sort at all

## Relationships
Everything under test is imported from `@infrastructure/persistence/search` (`src/infrastructure/persistence/search.ts`): `resolveSort`, `sortCollation`, `SORT_COLLATION`, `sortOf` and `withTiebreaker`. The tests use the real Mongoose `Schema` from `mongoose`, not a mock. The only exception is the last `sortCollation` case, which passes a stub `{ path: () => undefined }`.

## Notes
- `resolveSort` returning `undefined` is the signal for the caller to fall back to its default sort.
- The `_id` tiebreaker exists so paging stays stable.
- The `Object.entries` and `Object.keys` assertions check key order, which is the ranking order of the sort.
