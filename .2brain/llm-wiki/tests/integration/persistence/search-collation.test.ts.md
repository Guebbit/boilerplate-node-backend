---
source: tests/integration/persistence/search-collation.test.ts
source_sha256: d0b8beaa5d5c7497d8323e0b6b5cfb07cfdb99f88084bd4be18babc34ea55d92
context_sha256: 847f44b7c7afd939e4838a3b539d2a6e9bf264ef2275d573c2736fff4641b65b
generated_at: 2026-12-14T08:40:57.915197+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/search-collation.test.ts

## Purpose
Integration tests for the `search()` method of the repository factory. They pin down a rule: a whole-match text filter (`exact`) behaves identically in the returned page and in the total count, and it is case-insensitive only when the sort includes a free-text column. Otherwise the match is exact. The tests use a scratch model, so they check the factory's behavior rather than any specific module's. The file header links to `docs/reference/sorting.md#the-rule`.

## Key elements
- `Probe` / `probeModel`: a throwaway Mongoose model (`SearchCollationProbe`) with `name` (free text), `kind` (enum `'a' | 'b'`), `code` (the filtered text) and `at` (date).
- `probes`: a repository built with `createRepository`. It has an identity `transform`, `code` as the `exact` filter, and `name`, `kind` and `at` as the sortable columns.
- `storeRow()`: inserts one row whose `code` is lowercase `abc`, so the filter value `ABC` has the wrong case.
- `found(sort?, explicit?)`: runs `probes.search({ code: 'ABC', sort })` and returns `[items in page, meta.totalItems]`.
- `describe('a text filter under a sort')`: asserts the following outcomes for the `ABC` filter:
  - Case-blind (`[1, 1]`): sort `['name']`, sort `['kind', 'name']`, and explicit `{ name: 1 }`.
  - Exact (`[0, 0]`): sort `['kind']`, sort `['at']`, explicit `{ at: -1 }`, and no sort.
  - `probes.count({ code: 'ABC' })` returns 0, so the public count is exact.
  - An accented `é` filter does not match plain `e`, even under a text sort.
- `describe('the order of a text sort')`: a sort by `name` puts `apple` before `Banana`, so the order is case-insensitive.

## Relationships
- `src/infrastructure/persistence/create-repository.ts`: the unit under test. It supplies `createRepository` and the `Wire` type.
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module level to provide the test database. It is imported as `@tests/setup-test-db`.
- `scripts/contracts/authorization-roles-assembly.ts` and `scripts/ops/reencrypt.ts` are graph neighbors, but this file has no visible interaction with them.

## Notes
- The first `describe` seeds a row in `beforeEach`. The second one seeds its own rows and has no `beforeEach`. Isolation between tests relies on `setupTestDb()`, whose behavior is not shown here.
- Case-blindness is decided by the sort, not by the filter. An enum sort alone gives an exact match, but an enum followed by free text gives a case-blind one.
