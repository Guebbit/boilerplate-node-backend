---
source: tests/unit/infrastructure/persistence/search.test.ts
source_sha256: eac83e1185cc2e6fc3101ddcb304972ba2f66e8c41fbd3616c9bafdbd22718fa
context_sha256: 231bde0e0bc6c95446a96d8361b693e27ab15e66f39c0dffeff0a19f8aa3e1da
generated_at: 2026-12-14T13:56:32.810564+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/search.test.ts

## Purpose
Unit tests for `readAll`, the shared pager that every `personalData.collect` export uses to fetch all records. It replaced per-module page-size caps that silently truncated results. The tests pin down the loop's termination rule: a page shorter than `pageSize` is the only stop condition.

## Key elements
- **`describe('readAll')`** has four cases. Each passes a mocked `fetchPage` (`jest.fn`) and a `pageSize` to `readAll`.
  - **Single short page:** `[1, 2, 3]` with `pageSize` 10 returns the items. `fetchPage` is called once, with page `1`.
  - **Multiple pages:** pages `[1,2]`, `[3,4]`, `[5]` with `pageSize` 2 are concatenated into `[1,2,3,4,5]`. There are 3 calls, with page numbers `1, 2, 3`. Paging continues while pages are full and stops on the first short one.
  - **Empty first page:** `fetchPage` returns `[]` with `pageSize` 5. The result is `[]` after exactly one call.
  - **Exact multiple of `pageSize`:** pages `[1,2]` then `[]` with `pageSize` 2 give `[1,2]`. The empty page is a required second call to confirm the end.

## Relationships
- Imports `readAll` from `@infrastructure/persistence/search` (`src/infrastructure/persistence/search.ts`), which is the only unit under test. The header comment points to that file's docblock for the reasoning behind the short-page stop rule.

## Notes
- `fetchPage` receives a 1-based page number. The tests assert that numbering explicitly.
- Because only a short page ends the loop, a result set that is an exact multiple of `pageSize` always costs one extra fetch.
- No real persistence layer is involved. All paging behavior is simulated with mocks.
