---
source: tests/unit/scripts/audit/test-candidates.test.ts
generated_at: 2026-12-14T14:05:01.471488+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/audit/test-candidates.test.ts

## Purpose
Unit tests for the ESLint flat config at `scripts/audit/test-honesty/eslint.candidates.config.ts`. That config flags tests whose assertions are all weak, which is the one cut the lint gate does not make. These tests lint small test-file snippets with the config and check that it reports weak-only tests and leaves tests with a real assertion alone.

## Key elements
- `linter`: an ESLint `Linter` created with `configType: 'flat'`.
- `weakOnlyTests(code)`: lints a snippet as a test file named `sample.test.ts` (a virtual filename passed to the linter, not a file in the repo) using the candidates config. It returns the number of messages with severity `1` (warning), which it treats as the count of weak-only tests.
- Negative `it.each` cases ("leaves a test with a real assertion alone"): each expects 0 warnings. The snippets are:
  - a `toBeDefined()` alongside a `toBe(1)`;
  - two `rejects` assertions, `rejects.toThrow('boom')` and `rejects.toEqual(e)`;
  - a lone `rejects.toEqual(e)`.
- Positive `it.each` cases ("lists a test whose only assertion is weak"): each expects exactly 1 warning. The snippets are:
  - a lone `toBeDefined()`;
  - a `test(...)` containing only `expect(() => f()).not.toThrow()`;
  - a lone `resolves.toBeTruthy()`.

## Relationships
- Imports the default export of `scripts/audit/test-honesty/eslint.candidates.config.ts` and uses it as the config under test when linting the snippets. The test file has no other project dependencies.

## Notes
- Only severity-1 messages are counted, so errors and other rules' output are ignored. The config is expected to report weak-only tests as warnings.
- `rejects.toEqual(e)` is treated as a real assertion, even though it is a bare equality check on a rejection.
- `.not.toThrow()`, `toBeDefined()` and `resolves.toBeTruthy()` are treated as weak.
- Tests use `describe`, `it` and `expect` as globals, with no imports.
