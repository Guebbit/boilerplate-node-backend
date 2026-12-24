---
source: tests/unit/infrastructure/persistence/sort.test.ts
source_sha256: a09daa2a6bc26aeeaa7dc0bca0b1144284a0203d101cb61a4c4a1fe1f10da7d2
context_sha256: 231bde0e0bc6c95446a96d8361b693e27ab15e66f39c0dffeff0a19f8aa3e1da
generated_at: 2026-12-24T23:42:43.824823+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/sort.test.ts

## Purpose
Unit tests for the repository half of the `sort` grammar. They cover how `resolveSort` turns a contract-validated token array into a Mongo sort through a per-collection whitelist. They also cover the tiebreaker and collation helpers. Splitting a CSV query string into tokens is the transport's job (`parseFormCsvList`, tested in `request.test.ts`) and is not tested here. The header points to `docs/reference/sorting.md#the-rule`.

## Key elements
- **`sortable` fixture**: whitelist mapping wire fields to columns (`price`→`price`, `title`→`titleColumn`, `createdAt`→`createdAt`).
- **`withTiebreaker` tests**:
  - A sort that is not total gets `_id: -1` appended last.
  - A sort that already names `_id` is returned unchanged, direction included.
- **`resolveSort` tests**:
  - Tokens are ascending by default and descending with a `-` prefix.
  - Wire fields are mapped to columns.
  - Caller order is preserved.
  - The first mention of a field wins.
  - Non-whitelisted fields are dropped.
  - Non-string entries are ignored.
  - Prototype-style tokens (`constructor`, `__proto__`, `-toString`) don't resolve.
  - A bare string such as `'-price,title'` is treated as no sort.
  - It returns `undefined` when nothing survives, when the input is `undefined`, or when no whitelist is given. The caller then falls back to its default.
  - Results always end in `_id: -1`.
- **`sortOf` tests**: reads the `sort` key from a filter bag through the whitelist. It returns `undefined` if the key is absent.
- **`schema` fixture**: a real Mongoose `Schema` with `name` (free text), `kind` (enum text), `at` (Date) and `amount` (Number), plus the implicit `_id`.
- **`sortCollation` tests**:
  - Returns `SORT_COLLATION` when any sorted path is free text. Every sorted path is checked, so an enum followed by text still answers.
  - Returns `undefined` for enum-only, date, number, `_id`-only, unknown paths, or no sort.

## Relationships
Imports `resolveSort`, `sortCollation`, `SORT_COLLATION`, `sortOf` and `withTiebreaker` from `@infrastructure/persistence/search` (`src/infrastructure/persistence/search.ts`), the only module under test. The `sortCollation` tests use a real Mongoose `Schema`, and one test passes a stub `{ path: () => undefined }` instead.

## Notes
- `resolveSort` is deliberately lenient: it ignores bad input and returns `undefined` instead of throwing.
- The prototype-token test guards against resolving whitelist keys through `Object.prototype`.
- `withTiebreaker` is asserted with `Object.entries`, and one `resolveSort` test asserts with `Object.keys`, because key order is significant.
