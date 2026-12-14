---
source: tests/unit/scripts/audit/test-candidates.test.ts
source_sha256: 36999a73430b827887f5fd2d2e1a74e558aec09371087603aa442bb60bfe13b2
context_sha256: 5cfa1b7de4446186375099714ca9e1b3af14e9ed48449322b53b54f352950a6f
generated_at: 2026-12-14T09:19:44.668138+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/audit/test-candidates.test.ts

## Purpose
Unit tests for the ESLint flat config at `scripts/audit/test-honesty/eslint.candidates.config.ts`. That config flags tests whose assertions are all weak, which is the one cut the lint gate does not make. These tests lint small test-file snippets against the config and check which ones get reported.

## Key elements
- `linter`: an ESLint `Linter` instance created with `configType: 'flat'`.
- `weakOnlyTests(code)`: lints a snippet with the candidates config, using a virtual filename that only names the sample as a test file. It returns the number of messages with severity `1` (warning), which is the count of weak-only tests.
- "leaves a test with a real assertion alone" (`it.each`): expects 0 reports. Cases:
  - a weak `toBeDefined()` next to a real `toBe(1)`.
  - two `rejects` assertions, `toThrow('boom')` and `toEqual(e)`.
  - a lone `rejects.toEqual(e)`.
- "lists a test whose only assertion is weak" (`it.each`): expects exactly 1 report. Cases:
  - `toBeDefined()` alone.
  - `not.toThrow()` inside a `test(...)` call.
  - `resolves.toBeTruthy()`.

## Relationships
- Imports the default export of `scripts/audit/test-honesty/eslint.candidates.config.ts` and runs it through ESLint's `Linter`. That config is the only code under test.

## Notes
- Only severity-1 messages are counted. Other messages, such as parse errors, are ignored.
- Both `it(...)` and `test(...)` forms appear among the snippets.
- `rejects.toEqual(e)` is treated as a real assertion. `resolves.toBeTruthy()`, `not.toThrow()` and `toBeDefined()` are treated as weak.
- A test with at least one real assertion is not reported, even if it also contains weak ones.
