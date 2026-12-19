---
source: tests/unit/scripts/audit/test-candidates.test.ts
generated_at: 2026-12-19T06:36:51.737429+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/audit/test-candidates.test.ts

## Purpose
Unit tests for the ESLint flat config in `scripts/audit/test-honesty/eslint.candidates.config.ts`. That config flags tests whose assertions are all weak, which is the one cut the lint gate does not make. The tests lint small inline test snippets with the config and check which ones get flagged.

## Key elements
- `linter`: an ESLint `Linter` constructed with `configType: 'flat'`.
- `weakOnlyTests(code)`: runs `linter.verify` on a snippet with the candidates config, using a virtual filename (`sample.test.ts`) that is only a name passed to ESLint. It returns the number of messages with severity 1 (warnings), i.e. the count of weak-only tests.
- `describe('test-honesty candidates config')` has two `it.each` tables:
  - **Not flagged (count 0):**
    - a test mixing `toBeDefined()` with a real `toBe(1)`;
    - an async test with `rejects.toThrow('boom')` and `rejects.toEqual(e)`;
    - an async test with only `rejects.toEqual(e)`.
  - **Flagged (count 1):**
    - `it` with only `toBeDefined()`;
    - `test` with only `expect(() => f()).not.toThrow()`;
    - an async `it` with only `resolves.toBeTruthy()`.

## Relationships
- Imports the default export of `scripts/audit/test-honesty/eslint.candidates.config.ts` and runs it through ESLint's `Linter`. That config is the only code under test.

## Notes
- Only severity-1 messages count, so the config is expected to report candidates as warnings. Other messages, such as parse errors, are ignored.
- Both `it` and `test` call forms appear in the flagged cases.
- `rejects.toEqual` counts as a real assertion, while `not.toThrow`, `toBeDefined` and `resolves.toBeTruthy` count as weak.
