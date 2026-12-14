---
source: tests/cross-cutting/paginated-sort-is-total.test.ts
source_sha256: b2af0dc2a5b1fe4581921b88908b915e14db6b3c995de558f08cc0d28ccce529
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T08:31:01.211027+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/paginated-sort-is-total.test.ts

## Purpose
A syntactic guard test that scans production source under `src/` and fails if any sort used for pagination can produce ties. A `$sort` that a `$skip` pages through must end on a unique key (`_id`/`id`). Otherwise, when `createdAt` values collide, MongoDB's tie order can change between the count query and the page query. That can return a document on two pages or skip it entirely. The test reads source text and does not drive a database, so it covers pipelines nobody has written yet.

## Key elements
- `SOURCE_ROOT`: `src/` under `REPO_ROOT`, the tree that gets walked.
- `UNIQUE_KEYS`: `_id` and `id`, the keys accepted as a sort's last key.
- `TOTAL_SORT_CONSTANTS`: named sort constants trusted to be total (only `DEFAULT_SORT`).
- `listSourceFiles`: recursively lists `.ts` files and skips any directory named `tests`.
- `SORT_STAGE`: regex matching `$sort:` followed by an inline `{...}` literal, an identifier, or a `chosen ?? fallback` expression.
- `sortKeys`: extracts the declared keys of an inline sort literal, in order.
- `isTotal`: decides whether a spec is total.
  - For `chosen ?? fallback`, it checks only the fallback.
  - For an identifier, it checks membership in `TOTAL_SORT_CONSTANTS`.
  - For a literal, it checks that the last key is in `UNIQUE_KEYS`.
- `pagedSortStages`: collects `$sort` stages from files that also contain `$skip`.
- `pagedFindSorts`: finds `.sort(NAME).skip(` chains. It looks up `const NAME = {...}` in the same file and returns that literal.
- Two tests under `describe('every paged $sort is total')`:
  - One asserts that no paged aggregation `$sort` is non-total.
  - One asserts that no `find()`-paged sort constant is non-total.

## Relationships
- Imports `REPO_ROOT` from `@tests/paths` (`tests/support/paths.ts`) to locate `src/`.

## Notes
- Detection is by regex and by whole file. A `$sort` counts as paged if its file contains `$skip` anywhere, not if the two are in the same pipeline.
- Inline literals are matched up to the first `}`, which is exact only because sort specs don't nest.
- A `$sort` that names an identifier not in `TOTAL_SORT_CONSTANTS` fails, even if that identifier is actually total. A new total constant has to be added to the set.
- In the `??` case, the left side is assumed to come from `resolveSort`, which always closes on `_id`. That assumption is not verified by the test.
- `pagedFindSorts` only handles a constant declared in the same file as an inline literal. Other forms are not scanned.
