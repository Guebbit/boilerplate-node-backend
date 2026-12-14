---
source: tests/unit/infrastructure/persistence/search.test.ts
source_sha256: eac83e1185cc2e6fc3101ddcb304972ba2f66e8c41fbd3616c9bafdbd22718fa
context_sha256: 231bde0e0bc6c95446a96d8361b693e27ab15e66f39c0dffeff0a19f8aa3e1da
generated_at: 2026-12-14T09:12:38.658060+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/search.test.ts

## Purpose
Jest unit tests for `readAll`, the shared pager that every `personalData.collect` export uses instead of a per-module page-size cap that silently truncated results. The tests pin down the paging loop's stop condition: a short page ends the loop.

## Key elements
- `describe('readAll')` with four cases, each using a `jest.fn()` mock as `fetchPage` and passing a `pageSize`:
  - **Single short page**: `[1,2,3]` with `pageSize` 10 returns all items after one call, made with page `1`.
  - **Multiple pages**: pages `[1,2]`, `[3,4]`, `[5]` with `pageSize` 2 are concatenated. There are three calls, with page numbers `1, 2, 3` (1-based). The loop stops on the first short page.
  - **Empty first page**: a `fetchPage` that returns `[]` with `pageSize` 5 gives `[]` after one call.
  - **Exact multiple of `pageSize`**: pages `[1,2]` then `[]` with `pageSize` 2 make two calls. A full page forces one more fetch, and the empty page confirms the end.

## Relationships
- Imports `readAll` from `@infrastructure/persistence/search`, which is `src/infrastructure/persistence/search.ts`. This is the only module under test.
- The file header points to that module's docblock for why a short page is the only stop condition.

## Notes
- `fetchPage` is called with the 1-based page number only.
- A total that is an exact multiple of `pageSize` always costs one extra call.
- The tests use mocks only, with no real persistence layer.
