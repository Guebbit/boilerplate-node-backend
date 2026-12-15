---
source: tests/unit/scripts/testing/suites.test.ts
source_sha256: 8dbd6a43316846296504f728f5346eebcc26b5db5a9cf9eceb04a06a7c84e528
context_sha256: 840faeeaf4360bf95d56c7fee1cb30c7cb51acf2c7ea0a9680673e44d68a5620
generated_at: 2026-12-14T14:18:29.258400+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/testing/suites.test.ts

## Purpose
Unit tests for `isOutsideLightGate`, which decides which staged files the pre-commit hook runs on top of `complete:light:gates`. The tests guard both failure directions: a false "false" would let a new integration test skip the commit gate, and a false "true" would rerun a file the light gate already ran.

## Key elements
- `describe('isOutsideLightGate')` holds three `it.each` tables, each asserting a boolean result for a path:
  - **Returns `true`** (layers light leaves out): `tests/integration/**`, `tests/contract/**`, `tests/fuzz/**`, and module-level `src/modules/<module>/tests/integration/**` and `src/modules/<module>/tests/contract/**`.
  - **Returns `false`** (layers light already runs): `tests/unit/**`, `tests/cross-cutting/**`, and `src/modules/<module>/tests/unit/**`.
  - **Returns `false`** (not a jest test file): non-test source under a module (for example a `service.ts` directly in `src/modules/<module>/`), support files under `tests/support/`, and a `*.test.ts` file placed directly in a module directory rather than under a `tests/` layer directory.

## Relationships
- Imports `isOutsideLightGate` from `scripts/testing/suites.ts`, the only module under test.

## Notes
- The cases are path-string examples only, so the file is a pure function test with no filesystem access.
- The last table shows that a `*.test.ts` filename alone is not enough. The file must also sit under a recognised layer directory, such as `tests/integration`, to count as outside the light gate.
- The header comment references `docs/reference/package-scripts.md#test-scripts` as related documentation.
