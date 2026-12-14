---
source: scripts/eslint/barrel-allowed-sources.ts
source_sha256: 2981f06fd5e51245b414af8629399d051f55e670d294d2e65f955ad6ed69c48b
context_sha256: a650206425d48c28861911aa37d091e3e12aa58ea181d146ea7b0b6ef9cf5305
generated_at: 2026-12-14T07:18:56.855329+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/eslint/barrel-allowed-sources.ts

## Purpose
A custom ESLint rule (`barrelAllowedSources`) that restricts what a module's barrel (`index.ts`) may re-export. A barrel may publish services, domain rules, events and emails as values, and the model and presenter(s) as types only. Repositories, the model's runtime value, presenter functions and wiring files are never allowed, in any export form. The rule enforces the "published language" barrel rule from `docs/understand/strategic-ddd.md` §5.

## Key elements
- `barrelAllowedSources`: the exported rule, built with `ESLintUtils.RuleCreator.withoutDocs`. It takes no options and reports seven message ids (the local comments say "five", which is stale): `notAllowed`, `modelAsValue`, `modelNamedValue`, `presenterAsValue`, `presenterNamedValue`, `repositoryExport`, `wiringExport`.
- `VALUE_SOURCES`: stems allowed as values (`services`, `service`, `domain`, `events`, `emails`).
- `PRESENTER_SOURCES`: `presenter` and `presenters`.
- `TYPE_SOURCES`: `VALUE_SOURCES` plus `model` and the presenter stems. These are the stems allowed under `export type *`.
- `isRepositorySource`: true for the stem `repository`.
- `isWiringSource`: true for `routes`, `module`, `probes`, `metrics`, `analytics`, `audit`, `controllers`, and anything under `controllers/`.
- `isModelRuntimeValueName`: name-based check for a mongoose schema (`*Schema`, except names starting with `zod`), a toJSON transform (`apply*Transform`), or the model object (`*Model`).
- `sourceStem`: normalises a specifier by stripping the leading `./` and a trailing `/index`.
- Visitors in `create`:
  - `Program` builds a map from local import names to source stems.
  - `ExportAllDeclaration` checks `export *` and `export type *`. Repository and wiring sources are reported first. Type-only exports must come from `TYPE_SOURCES`. A value `export *` from `model` or a presenter gets its own message. Anything else must be in `VALUE_SOURCES`.
  - `ExportNamedDeclaration` checks `export { x } from './y'`. Repository and wiring sources are reported first. For a `model` source, a non-type export reports each specifier whose name matches `isModelRuntimeValueName`. For a presenter source, any non-type export is reported. Value sources pass. Anything else is `notAllowed`.
  - The same visitor also handles `export { x }` with no source. It resolves the source through the import map and applies the repository and wiring checks. The rest of this branch is cut off in the provided excerpt.

## Relationships
- `scripts/eslint/index.ts` is a neighbor in the dependency graph. It presumably registers or exports this rule, but its contents are not shown here.
- `tests/unit/scripts/eslint/barrel-allowed-sources.test.ts` is the unit test for this rule.

## Notes
- `export type * from './model'` is the only way the model leaves a barrel. `export *` from `./model` or a presenter is an error.
- Named picks from `./model` are judged by name against this repo's naming convention. Zod schemas named `zod<Name>Schema` are explicitly exempt.
- Named picks from a presenter are always rejected unless the export is type-only.
- The header comment says `factories` is never allowed from any barrel and that a separate `no-restricted-imports` pattern already bans that import, so this rule has no allowance or check for it.
- Within the shown code, the `Program` visitor records every import in the file, including non-relative ones.
- Stem matching is by file stem only. A nested path such as `./services/index` normalises to `services`, but other nested paths like `./foo/bar` stay as written and fall to `notAllowed`, except that anything under `controllers/` counts as wiring.
