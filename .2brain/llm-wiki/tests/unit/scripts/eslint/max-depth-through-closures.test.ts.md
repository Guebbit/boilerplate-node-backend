---
source: tests/unit/scripts/eslint/max-depth-through-closures.test.ts
source_sha256: 03554c4ad227dbf4380612b0da4a4053085197ff472e42ba785458a4041fa8f9
context_sha256: 432e0ccfb01b4621c7e32c72473a58e6ebba185f365b9b2026ca83b4569227bb
generated_at: 2026-12-14T14:12:10.638819+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/max-depth-through-closures.test.ts

## Purpose
Unit tests for the custom ESLint rule `max-depth-through-closures`. They pin down what counts as a nesting level, how the depth count carries into callbacks and arrow/function expressions, and what resets it. The snippets are JavaScript ports of the PHP twin's `Nesting` fixtures (Reds, Greens, FileLevel, ProductionLimits), so both backends give the same verdict for the same code shape.

## Key elements
- `tester`: an ESLint `RuleTester` configured with `ecmaVersion: 'latest'` and `sourceType: 'module'`.
- `PROD`: options `[{ max: 3 }]`, production's limit of three levels.
- `SPEC`: options `[{ max: 4 }]`, a test file's limit of four levels.
- `tester.run('max-depth-through-closures', maxDepthThroughClosures as never, { valid, invalid })`: the single test run. The rule is cast with `as never` to satisfy the typings.
- Invalid cases expect the `tooDeep` message ID, with a `line` and sometimes `data: { level, max }`. A violation is reported once, on the first block that exceeds the limit.

## Relationships
- Imports `maxDepthThroughClosures` from `scripts/eslint/max-depth-through-closures.ts`, the rule under test. This is the only dependency.

## Notes
Behaviors the cases encode:
- **Carrying:** depth carries through callbacks, through an arrow into the function expression it returns, and through nested callbacks (the depths add up). Plain `max-depth` would restart at a callback.
- **Restarting:** class methods and object-literal methods restart at zero. A file-level callback, such as a spec's `it(...)`, starts at zero.
- **Headers and conditions:** a loop header, a `switch` discriminant, an `else if` condition, and a callback inside an `if` condition are all on the outer level, so they are not counted one deeper.
- **`else if`:** a chain opens no level of its own.
- **`try`:** `catch` and `finally` clauses are one level deeper than the `try` that owns them. `switch`, `try` and `while` each open a level, and a case body is one deeper (this case is cut off in the visible portion).
- **Default:** with no option given, the limit is three.
