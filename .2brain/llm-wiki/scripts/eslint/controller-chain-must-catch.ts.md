---
source: scripts/eslint/controller-chain-must-catch.ts
source_sha256: c9d8a6eab196d1d21338130c16cd1bc6a725344a28fd015962c1990a0eae2c90
context_sha256: 374891e5a2c6da5ee314aaa3ff97c193e60744f1ead2f21afd248453d42cfd60
generated_at: 2026-12-14T10:08:46.139498+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/eslint/controller-chain-must-catch.ts

## Purpose
Defines a custom ESLint rule, `controllerChainMustCatch`, that requires a promise chain started in a controller to end in `.catch()`. The global handler in `app.ts` acts as a safety net, but it can't clean up after a failure (e.g. orphaned uploads), can't record domain metrics, and can misreport client errors as 500s. The rule makes those handlers explicit.

## Key elements
- `controllerChainMustCatch` — the exported rule, built with `ESLintUtils.RuleCreator.withoutDocs`. It is of type `problem`, takes no options and reports a single message ID, `missing`. It visits every `CallExpression`.
- `chainMethods` — collects the method names of a call chain, from the outermost call inward.
- `insidePromiseHandler` — true if the chain sits inside a function passed to `.then`, `.catch` or `.finally`. Such a chain rejects into the owning chain, so it is not reported.
- `insideExportedFunction` — finds the outermost enclosing function and checks that it is exported. That means a named or default export, directly or via a `const` declarator. Only exported handlers are checked, because Express ignores returned promises. Private helpers that return their chain delegate to their caller.
- `isPromiseCallbackFunction`, `isEnclosingFunction`, `grandparentOf`, `HANDLER_METHODS` — small AST helpers and constants used by the checks above.
- `ParentOf` — a type for a parent-lookup function. The rule builds it per visited call from `context.sourceCode.getAncestors()`, because TSESTree doesn't type `.parent`.

## Relationships
- `scripts/eslint/index.ts` is the neighbor in the same directory, most likely where the rule is registered or exported (the content here does not show it).
- `tests/unit/scripts/eslint/controller-chain-must-catch.test.ts` is the unit test for this rule.

## Notes
- A call is reported only if all of these hold:
  - it is the outermost call of its chain. Inner calls are skipped when their parent is a member expression whose object is the node.
  - the chain includes `.then` and has no `.catch` anywhere in its method names.
  - it is not inside a promise handler callback.
  - it is inside an exported function.
- The check is for the presence of `.catch`, not its position. A `.catch` before a trailing `.then` or `.finally` still satisfies the rule.
- Chains with no `.then`, such as a bare `.catch`-less `fetch()` or awaited calls, are never flagged.
- Reporting chains inside promise handlers is deliberately avoided, since it would push people to silence the rule.
- The rule does not itself restrict which files count as controllers. That scoping must come from how it is configured elsewhere.
