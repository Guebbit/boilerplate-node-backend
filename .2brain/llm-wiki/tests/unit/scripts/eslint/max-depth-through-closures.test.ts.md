---
source: tests/unit/scripts/eslint/max-depth-through-closures.test.ts
source_sha256: 03554c4ad227dbf4380612b0da4a4053085197ff472e42ba785458a4041fa8f9
context_sha256: 432e0ccfb01b4621c7e32c72473a58e6ebba185f365b9b2026ca83b4569227bb
generated_at: 2026-12-14T09:26:51.043910+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/max-depth-through-closures.test.ts

## Purpose
Unit tests for the custom ESLint rule `maxDepthThroughClosures`. They pin down what counts as a nesting level, how the depth count carries through callbacks (unlike core `max-depth`, which restarts at each function), and what resets the count. The snippets are JavaScript ports of the PHP twin's `Nesting` fixtures (Reds, Greens, FileLevel, ProductionLimits), so both backends give the same answer for the same code shape.

## Key elements
- `tester`: an ESLint `RuleTester` configured with `ecmaVersion: 'latest'` and `sourceType: 'module'`.
- `PROD`: options `[{ max: 3 }]`, production's limit.
- `SPEC`: options `[{ max: 4 }]`, a test file's limit.
- `tester.run('max-depth-through-closures', maxDepthThroughClosures as never, { valid, invalid })`: the single suite. The rule is cast `as never` to satisfy the RuleTester typing.
- Invalid cases expect the `tooDeep` messageId, in some cases with `line` and `data: { level, max }`.

## Relationships
- Imports `maxDepthThroughClosures` from `scripts/eslint/max-depth-through-closures.ts`, the rule under test. This is the only dependency.

## Notes
Behaviors the cases encode:
- **Carrying:** depth carries through arrow functions and callbacks, including nested callbacks (they add up) and an arrow into the function expression it returns.
- **Restarts:** class methods and object-literal methods restart at zero. A file-level callback, such as a spec's `it(...)`, starts at zero.
- **`else if`:** an `else if` chain opens no level of its own.
- **Outer-level expressions:** a loop header, a `switch` discriminant and an `else if` condition sit on the outer level. A callback inside any of them starts from that outer depth, not one deeper. The invalid cases assert the exact reported line to distinguish the two counts.
- **`try`:** the `catch` and `finally` clauses are each one level deeper than the `try`. `switch`, `try` and `while` each open a level, and a case body is one deeper.
- **Default:** with no options, the limit is production's three.
- **Reporting:** a violation is reported once, on the first block that exceeds the limit (for example the fourth block with `max: 3`).
