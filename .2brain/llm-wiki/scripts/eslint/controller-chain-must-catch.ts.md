---
source: scripts/eslint/controller-chain-must-catch.ts
source_sha256: c9d8a6eab196d1d21338130c16cd1bc6a725344a28fd015962c1990a0eae2c90
context_sha256: 374891e5a2c6da5ee314aaa3ff97c193e60744f1ead2f21afd248453d42cfd60
generated_at: 2026-12-14T07:19:17.194186+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/eslint/controller-chain-must-catch.ts

## Purpose
Defines a custom ESLint rule, `controllerChainMustCatch`, that requires a promise chain started in a controller to end in `.catch()`. The global handler in `app.ts` is only a safety net: it can answer a misleading status (e.g. a bad request reported as 500), and it cannot clean up after a failure (e.g. an orphaned upload) or record a domain metric.

## Key elements
- `controllerChainMustCatch` (exported): the rule, built with `ESLintUtils.RuleCreator.withoutDocs`. It has type `problem`, no options, and one message id, `missing`. It visits every `CallExpression` and reports the node when all of the following hold:
  - it is the outermost call of its chain (the parent is not a `MemberExpression` whose `object` is this node);
  - the chain contains `then` but not `catch`;
  - it is not inside a promise handler callback;
  - it is inside an exported function.
- `chainMethods`: collects the method names of a chain, from the outermost call inwards.
- `insidePromiseHandler`: true if the chain sits inside a function expression or arrow function passed to `.then`, `.catch`, or `.finally`. That chain rejects into the owning chain, so it is not reported.
- `insideExportedFunction`: finds the outermost enclosing function. It returns true only if that function is exported, either directly or as a `const` initialiser, through a named or default export. Only the exported handler (called by Express, which ignores returned promises) owes the `.catch()`. Private helpers that return their chain delegate to their caller.
- `isPromiseCallbackFunction`, `isEnclosingFunction`, `grandparentOf`, `HANDLER_METHODS`: small helpers and type guards for the checks above.
- `ParentOf`: a parent-lookup function type. Its map is built per visited call from `context.sourceCode.getAncestors()`, because TSESTree does not type `.parent`.

## Relationships
- `scripts/eslint/index.ts` is a neighbor in the dependency graph. This file's `controllerChainMustCatch` export is presumably registered there; that file's contents are not shown.
- `tests/unit/scripts/eslint/controller-chain-must-catch.test.ts` is the unit test for this rule.

## Notes
- The rule has no path scoping of its own, so applying it only to controllers must be done by whatever configures it.
- A chain whose only method calls are not `then` (e.g. only `.catch` or `.finally`) is never reported; the `then` check is the trigger.
- The `.catch` check looks anywhere in the chain, not only at the end. A chain such as `.catch(...).then(...)` is therefore accepted even though it does not literally end in `.catch`.
- Chains in non-exported helpers are deliberately not flagged. A comment gives a reset-request handler as an example, where the caller's `.catch` intentionally swallows the error.
