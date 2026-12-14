---
source: tests/unit/scripts/eslint/barrel-allowed-sources.test.ts
source_sha256: dcc5a5caa9b6f55c5c497764782abfebd75e936cf9fb59a00dc6b387cb56d26e
context_sha256: 18292c15d49e8c2ac215e133e7a54fa8e10004a51ef82f92fb075e84125dbbed
generated_at: 2026-12-14T09:26:19.146806+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/barrel-allowed-sources.test.ts

## Purpose
Unit tests for the `barrelAllowedSources` ESLint rule. Using ESLint's `RuleTester`, the file runs one known-bad input per check rather than a case table. The checks are the star-export, named-export and model-name-heuristic paths. Each of them independently stops a repository or a wiring file from leaving a module barrel.

## Key elements
- `tester`: a `RuleTester` configured with the `@typescript-eslint/parser`, `ecmaVersion: 'latest'` and `sourceType: 'module'`. The TypeScript parser is required because `export type *` is TypeScript-only syntax.
- `tester.run('barrel-allowed-sources', barrelAllowedSources as never, …)`: the rule is cast to `never` to satisfy `RuleTester`'s types.
- **Valid cases**: type-only star exports from `./model`, `./presenter` and `./presenters`. The plural `presenters` is for modules that present more than one resource shape.
- **Invalid cases**, grouped by the `messageId` they expect:
  - `modelAsValue`: `export * from './model'`.
  - `repositoryExport`: `export * from './repository'`, `export { productRepository } from './repository'`, and the source-less form (import `productRepository`, then `export { productRepository }`).
  - `wiringExport`: `export type * from './routes'`, which is refused even when type-only.
  - `modelNamedValue`: `export { userSchema } from './model'`, checked by name, not by source.
  - `notAllowed`: `export { resolveTaxRate } from './tax'`, run with the filename `src/modules/notes/index.ts`.
  - `presenterAsValue`: `export * from './presenter'`.
  - `presenterNamedValue`: `export { presentProduct } from './presenter'`, plus its source-less form.

## Relationships
- Imports `barrelAllowedSources` from `scripts/eslint/barrel-allowed-sources.ts` and tests it. The `messageId` values above are the ones that rule reports.

## Notes
- A named re-export from `./model` is judged by its name. For example, `userSchema` reads as the mongoose schema by the repo's naming convention. A named export from `./presenter` has no such exception, because `export type *` already covers every type worth naming.
- The source-less cases show that the rule resolves `export { x }` through its own import map, since the export statement carries no `from`.
- Only the `notAllowed` case sets a `filename`. All other cases use the `RuleTester` default.
- The header comment refers to a sibling `comment-links.test.ts` for the reasoning behind the one-case-per-check style.
