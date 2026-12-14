---
source: tests/unit/infrastructure/persistence/sort.test.ts
source_sha256: 0ea1f045997d5f218d4077ae03a1daaf86a083920df4f23ba99c776fb5dd5010
context_sha256: 231bde0e0bc6c95446a96d8361b693e27ab15e66f39c0dffeff0a19f8aa3e1da
generated_at: 2026-12-14T09:12:51.104972+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/sort.test.ts

## Purpose
Unit tests for the repository half of the `sort` grammar in `@infrastructure/persistence/search`. They check that `resolveSort` turns a contract-validated token array into a Mongo sort through a per-collection whitelist, and that the related helpers (`withTiebreaker`, `sortOf`, `sortCollation`) behave as specified. The transport half (CSV splitting) is `parseFormCsvList`, tested in `request.test.ts`. The file header references `docs/reference/sorting.md#the-rule`.

## Key elements
- **`sortable` fixture**: whitelist mapping wire fields to columns (`price`→`price`, `title`→`titleColumn`, `createdAt`→`createdAt`).
- **`withTiebreaker` tests**: a sort that isn't total gets `_id: -1` appended; a sort that already names `_id` is returned unchanged, direction included.
- **`resolveSort` tests**:
  - Non-string entries are ignored rather than throwing.
  - Tokens are ascending by default and descending with a `-` prefix.
  - Caller order is preserved.
  - `_id: -1` is always appended so paging stays stable.
  - The first mention of a field wins.
  - Fields outside the whitelist are dropped.
  - Prototype names (`constructor`, `__proto__`, `toString`) don't resolve.
  - A bare string such as `'-price,title'` yields `undefined`.
  - `undefined` is returned when nothing survives (undefined input, no valid tokens, or no whitelist), so the caller can fall back to its default.
- **`sortOf` tests**: reads the `sort` key off a filter bag through the whitelist, and returns `undefined` when there is none.
- **`schema` fixture**: a real Mongoose `Schema` with free-text `name`, enum `kind`, date `at`, number `amount`, plus the implicit `_id`.
- **`sortCollation` tests**: returns `SORT_COLLATION` when any sorted path is free text, including when an enum path comes first. Returns `undefined` for enum-only, date, number, `_id`-only, unknown paths, or no sort.

## Relationships
Tests the exports `resolveSort`, `sortCollation`, `SORT_COLLATION`, `sortOf` and `withTiebreaker` from `src/infrastructure/persistence/search.ts`, imported via the `@infrastructure` alias. It uses `Schema` from `mongoose` for the `sortCollation` cases.

## Notes
- The repository deliberately does not split CSV strings; that is the transport layer's job.
- The `sortCollation` "no sort" case passes a stub `{ path: () => undefined }` instead of a real schema, so `sortCollation` only needs a `path` lookup.
- Prototype-pollution-style tokens are tested explicitly, so whitelist lookup must not fall through to inherited properties.
