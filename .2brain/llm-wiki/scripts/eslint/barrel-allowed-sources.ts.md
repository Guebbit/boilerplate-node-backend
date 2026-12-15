---
source: scripts/eslint/barrel-allowed-sources.ts
source_sha256: 2981f06fd5e51245b414af8629399d051f55e670d294d2e65f955ad6ed69c48b
context_sha256: a650206425d48c28861911aa37d091e3e12aa58ea181d146ea7b0b6ef9cf5305
generated_at: 2026-12-14T10:08:25.804467+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/eslint/barrel-allowed-sources.ts

## Purpose
A custom ESLint rule (`barrelAllowedSources`) that restricts what a module's barrel (`index.ts`) may re-export. A barrel may publish services, domain rules, events and emails as values, and the model and presenter(s) as types only. Repositories, the model's runtime value, presenter functions and wiring files are forbidden in any export form. It enforces the "published language" barrel rule from `docs/understand/strategic-ddd.md` §5.

## Key elements
- `barrelAllowedSources`: the exported rule, built with `ESLintUtils.RuleCreator.withoutDocs`. It takes no options and has seven message ids (a doc comment says "five", but seven are declared).
- `VALUE_SOURCES`: `services`, `service`, `domain`, `events`, `emails`. These may be `export *`'d or name-picked as values.
- `PRESENTER_SOURCES`: `presenter`, `presenters`.
- `TYPE_SOURCES`: `VALUE_SOURCES` plus `model` and the presenter sources. This is the allowlist for `export type *`.
- `isRepositorySource` and `isWiringSource`: always forbidden. The repository stem is `repository`. Wiring stems are `routes`, `module`, `probes`, `metrics`, `analytics`, `audit`, `controllers` and `controllers/*`.
- `isModelRuntimeValueName`: matches names ending in `Schema` (except those starting with `zod`), `apply*Transform`, and names ending in `Model`. It is used to check named picks from `./model`.
- `sourceStem`: normalises a specifier by stripping the leading `./` and a trailing `/index`.
- Visitors:
  - `Program` builds a map from imported local names to source stems.
  - `ExportAllDeclaration` checks `export *` and `export type *`.
  - `ExportNamedDeclaration` checks `export { x } from './y'`. It also checks `import {x}; export {x}` re-exports by looking the name up in the import map.
- Message ids: `notAllowed`, `modelAsValue`, `modelNamedValue`, `presenterAsValue`, `presenterNamedValue`, `repositoryExport`, `wiringExport`.

## Relationships
- `scripts/eslint/index.ts` is a sibling in the local ESLint plugin directory. It presumably registers or exports this rule, but the visible content doesn't show that.
- `tests/unit/scripts/eslint/barrel-allowed-sources.test.ts` is the unit test for the rule.

## Notes
- Repository and wiring sources are reported first via `reportSource`, in every export form, before any allowlist check.
- `export * from './model'` and `export * from './presenter(s)'` are reported specifically (`modelAsValue` and `presenterAsValue`). Only the `export type *` form is allowed.
- Named picks from `./model` are checked by name only, so a pure helper passes but a schema, transform or model object does not. Any non-type named pick from a presenter is reported.
- `factories` has no allowance in this rule. The header comment says a separate `no-restricted-imports` pattern (`factoriesImportPattern`) already refuses that import.
- Matching depends on this repo's naming conventions (`<name>Schema`, `apply<Name>Transform`, `<name>Model`, `zod<Name>Schema`).
- Only relative `./` specifiers are normalised. Other specifier shapes are passed through as the stem and are reported as `notAllowed` when exported.
