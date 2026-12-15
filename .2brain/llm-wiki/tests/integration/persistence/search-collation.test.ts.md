---
source: tests/integration/persistence/search-collation.test.ts
source_sha256: d0b8beaa5d5c7497d8323e0b6b5cfb07cfdb99f88084bd4be18babc34ea55d92
context_sha256: 5f9446feb706710f0cac331be2cac5c1276721901b63944e6356be8e291a79cb
generated_at: 2026-12-14T13:14:41.388569+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/search-collation.test.ts

## Purpose
Integration test that pins down when `search()` from the persistence repository factory treats a whole-match text filter as case-blind. The rule is the same for the page and the total count. Matching is case-blind only when the list is ordered by free text. It uses a scratch model, so the behavior under test belongs to the factory and not to any one module. It references `docs/reference/sorting.md#the-rule`.

## Key elements
- `Probe` / `probeModel`: a throwaway Mongoose model (`SearchCollationProbe`) with four fields.
  - `name`: free text.
  - `kind`: text restricted to the enum `'a' | 'b'`.
  - `code`: the field the whole-match filter uses.
  - `at`: a date.
- `probes`: a repository from `createRepository`. It has an identity `transform`, `exact: { code }` as the filter, and `sortable: { name, kind, at }`.
- `storeRow()`: inserts one row whose `code` is lowercase `'abc'`, so the filter `'ABC'` has the wrong case.
- `found(sort?, explicit?)`: runs `probes.search({ code: 'ABC', sort })` and returns `[items.length, meta.totalItems]`. The optional `explicit` argument is passed as the third argument to `search()`.
- `describe('a text filter under a sort')`: inserts the row before each test. The expected `[page, total]` results are:
  - Sort `['name']`: `[1, 1]`.
  - Sort `['kind', 'name']`: `[1, 1]`.
  - Explicit `{ name: 1 }`: `[1, 1]`.
  - Sort `['kind']`: `[0, 0]`.
  - Sort `['at']`: `[0, 0]`.
  - Explicit `{ at: -1 }`: `[0, 0]`.
  - No sort: `[0, 0]`.
  - `probes.count({ code: 'ABC' })` is `0`.
  - An accented `é` filter does not match a stored plain `e`, even when sorted by `name`.
- `describe('the order of a text sort')`: sorting by `name` returns `apple` before `Banana`, so the text sort order is case-insensitive.

## Relationships
- `src/infrastructure/persistence/create-repository.ts`: the unit under test. The file imports `createRepository` and the `Wire` type. It exercises `search()` and `count()` and the `searchable` options (`exact`, `sortable`).
- `tests/support/setup-test-db.ts`: imported as `setupTestDb` through the `@tests/setup-test-db` alias. It is called at module top level to prepare the test database.

## Notes
- The three tests that sort or filter on text-ordered columns (`name`, or `kind` followed by `name`) show that an enum column alone does not make the match case-blind. Free text must be in the sort.
- The second `describe` block has no `beforeEach` and creates its own rows. Any cleanup between tests depends on `setupTestDb`, which isn't shown here.
