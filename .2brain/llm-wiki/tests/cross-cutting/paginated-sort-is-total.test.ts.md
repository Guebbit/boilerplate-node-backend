---
source: tests/cross-cutting/paginated-sort-is-total.test.ts
source_sha256: f53ba3019ea3d40ec2dd5887612f94bc1c82f7dd9ea9f84d025259376430a0df
context_sha256: d77041d204eb8b97ac1dd8cedd06475c56150f39d49f1f3541168f88612e0ec0
generated_at: 2026-12-14T12:58:44.076236+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/paginated-sort-is-total.test.ts

## Purpose
A static guard test that checks every `$sort` used alongside paging (`$skip`) in the production source ends on a unique key, so the sort order is total. MongoDB doesn't guarantee an order among documents with equal sort keys. If ties reorder between a paged read's count query and its page query, a document can appear on two pages or on none. The test exists because one aggregation-based repository sorted on `createdAt` alone and nothing asserted that the `DEFAULT_SORT` tiebreaker (`_id`) reached it. It reads source text and does not query a database, so it also covers pipelines not yet written.

## Key elements
- `SOURCE_ROOT`: `src/` under `REPO_ROOT`.
- `UNIQUE_KEYS`: `_id` and `id`. A sort is total if its last key is one of these.
- `TOTAL_SORT_CONSTANTS`: named sort constants known to be total. It currently holds only `DEFAULT_SORT`.
- `listSourceFiles`: recursively lists `.ts` files and skips any directory named `tests`.
- `SORT_STAGE`: a regex matching `$sort:` followed by an inline `{...}` literal, an identifier, or `a ?? b`.
- `sortKeys` and `isTotal`: `sortKeys` pulls key names from an inline spec. `isTotal` returns true if the final key is unique or the constant is in the known-total set. For `chosen ?? fallback` it checks only the right-hand fallback, because the left side is assumed to be a `resolveSort` result that always closes on `_id`.
- `pagedSortStages`: collects every `$sort` stage from source files that contain `$skip`.
- `pagedFindSorts`: finds `.sort(NAME).skip(` chains. It then looks up `const NAME = {...}` in the same file and returns the file, name and literal.
- Test suite `every paged $sort is total`:
  - The first test expects no aggregation `$sort` in a paged file to be non-total.
  - The second test expects every `find()`-paged sort constant to be total. It also has a canary assertion that at least one such sort is found, since the audit-log reads use this pattern.

## Relationships
- Imports `REPO_ROOT` from `@tests/paths`, which maps to `tests/support/paths.ts`. This anchors the scan at the repo's `src/` directory.

## Notes
- The check is syntactic and deliberately narrow.
  - An inline sort is parsed with a non-greedy match to the first `}`, which is exact only because sort specs don't nest.
  - A sort constant defined elsewhere is trusted only if it is listed in `TOTAL_SORT_CONSTANTS`. Otherwise it fails.
  - The `find()` check resolves constants only when they are declared in the same file with an inline literal.
- A new shared total sort constant must be added to `TOTAL_SORT_CONSTANTS`, or the first test will flag it.
- Files under any `tests` directory inside `src/` are excluded from the scan.
