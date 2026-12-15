---
source: tests/unit/scripts/eslint/barrel-allowed-sources.test.ts
source_sha256: dcc5a5caa9b6f55c5c497764782abfebd75e936cf9fb59a00dc6b387cb56d26e
context_sha256: 18292c15d49e8c2ac215e133e7a54fa8e10004a51ef82f92fb075e84125dbbed
generated_at: 2026-12-14T14:11:43.315796+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/eslint/barrel-allowed-sources.test.ts

## Purpose
Unit tests for the `barrelAllowedSources` ESLint rule. The rule controls which sibling files a module barrel (`index.ts`) may re-export. Each rule check gets one known-bad input rather than a case table. The checks are star exports, named exports and the model-name heuristic. Each one independently guards against a repository or a wiring file leaving the barrel.

## Key elements
- `tester`: an ESLint `RuleTester` configured with the `@typescript-eslint/parser`, `ecmaVersion: 'latest'` and `sourceType: 'module'`. The TypeScript parser is required because `export type *` is TypeScript-only syntax.
- `tester.run('barrel-allowed-sources', barrelAllowedSources as never, …)`: runs the valid and invalid cases below.
- **Valid cases**: `export type * from` `./model`, `./presenter` and `./presenters`. The plural form covers a module that presents more than one resource shape.
- **Invalid cases**, by `messageId`:
  - `modelAsValue`: `export * from './model'`.
  - `repositoryExport`: `export * from './repository'`, a named `productRepository` re-export, and the source-less `import … ; export { productRepository }` form.
  - `wiringExport`: `export type * from './routes'`. Wiring is refused even as a type-only star export.
  - `modelNamedValue`: `export { userSchema } from './model'`.
  - `notAllowed`: `export { resolveTaxRate } from './tax'`, linted with `filename: 'src/modules/notes/index.ts'`.
  - `presenterAsValue`: `export * from './presenter'`.
  - `presenterNamedValue`: `export { presentProduct } from './presenter'`, and the source-less form.

## Relationships
- Imports `barrelAllowedSources` from `scripts/eslint/barrel-allowed-sources.ts` and exercises it through `RuleTester`. The rule is cast `as never` to satisfy the tester's typing.

## Notes
- The header comment refers to `comment-links.test.ts` for the reasoning behind the one-bad-input-per-check style.
- The model may leave a barrel only as types. Named value picks from `./model` are judged by name: `userSchema` reads as the mongoose schema by the repo's naming convention. A genuinely pure helper is the stated exception.
- The presenter has no such named exception. Its output type is the only thing it may publish, and `export type *` already covers that.
- The source-less cases (`import … ; export { x }`) check that the rule resolves the export through its own import map, since the export statement carries no `from`.
- The `productRepository` named case is in the file because that name reached a barrel undetected once.
