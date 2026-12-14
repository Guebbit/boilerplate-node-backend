---
source: tests/unit/scripts/testing/suites.test.ts
source_sha256: 8dbd6a43316846296504f728f5346eebcc26b5db5a9cf9eceb04a06a7c84e528
context_sha256: 840faeeaf4360bf95d56c7fee1cb30c7cb51acf2c7ea0a9680673e44d68a5620
generated_at: 2026-12-14T09:33:17.246972+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/testing/suites.test.ts

## Purpose
Unit tests for `isOutsideLightGate`, which decides which staged files the pre-commit hook runs on top of `complete:light:gates`. The tests assert both directions: a false negative would let a new integration test skip the commit gate, and a false positive would rerun a file the light gate already ran. The file's header links to `docs/reference/package-scripts.md#test-scripts`.

## Key elements
- `describe('isOutsideLightGate')` holds three `it.each` tables:
  - **Returns `true`** (layers light leaves out) for:
    - `tests/integration/...`
    - `tests/contract/...`
    - `tests/fuzz/...`
    - module-level `src/modules/<module>/tests/integration/...`
    - module-level `src/modules/<module>/tests/contract/...`
  - **Returns `false`** (light already runs these) for:
    - `tests/unit/...`
    - `tests/cross-cutting/...`
    - module-level `src/modules/<module>/tests/unit/...`
  - **Returns `false`** (not a jest test file) for:
    - a plain source file under `src/modules/<module>/` (not in a `tests/` directory)
    - a support file under `tests/support/`
    - a `*.test.ts` file placed directly in a module directory, outside any `tests/` directory

## Relationships
- Imports `isOutsideLightGate` from `scripts/testing/suites.ts`, the only module under test. The test uses real path strings and no mocks.

## Notes
- Both top-level `tests/<layer>/` and per-module `src/modules/*/tests/<layer>/` layouts are covered.
- The last table shows that a `*.test.ts` name alone isn't enough: the file must also sit under a recognized `tests/` layer directory for the function to count it as a jest test file.
