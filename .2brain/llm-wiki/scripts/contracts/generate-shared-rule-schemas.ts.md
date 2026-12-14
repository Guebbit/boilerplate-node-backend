---
source: scripts/contracts/generate-shared-rule-schemas.ts
generated_at: 2026-12-14T07:12:10.254681+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-shared-rule-schemas.ts

## Purpose
A `tsx` script, run as part of `npm run regenerate`, that derives two kinds of committed artifacts from the shared rules files. The first is a JSON Schema for each rules file's Zod schema, so the PHP twin can validate without Zod. The second is a generated `as const` TypeScript file (written to the `<out>` path of each spec), so code imports the data instead of reading YAML. With `--check` it reports stale files instead of rewriting them.

## Key elements
- `SHARED_DIRECTORY`: the `shared/` folder under `REPO_ROOT`, where the JSON Schemas are written.
- `GeneratedSource` (interface): one rules file to generate from, with its repo-relative `source` YAML path, the Zod `schema` that checks it, and a `GenerateSpec`.
- `SCHEMA_EXPORTS`: the list of `[folder, name, schema]` tuples to export as JSON Schema. It holds every `SHARED_RULES` entry, `authorization-roles` (from `rolesDocumentSchema`) and `personas` (from `personasSchema`). The last two are listed here because infrastructure must not import them, or because the kernel loads them at boot.
- `writeSchemas()`: converts each schema with Zod 4's `z.toJSONSchema` and writes or checks `shared/<folder>/schemas/<name>.generated.schema.json`.
- `loadModuleSource(moduleName)`: dynamically imports `src/modules/<m>/rules.schema.ts` and reads its `rulesSchema` and `rulesGenerate` exports. It targets `rules.yaml`.
- `camelCaseOf`: turns a kebab-case folder name into camelCase.
- `ModuleBlock` / `MODULE_BLOCKS`: a table of the data blocks a module's descriptor YAML (`src/modules/<m>/module.yaml`, discovered on disk) may carry. The rows are `rateLimits` (written to `rate-limits.generated.ts` in the module's folder, export `<module>RateLimitData`) and `jobs` (written to `jobs.generated.ts` in the module's folder, export `<module>JobData`). Adding a block means adding one row.
- `collectBlockSources(block)`: finds the modules whose descriptor YAML declares the block's key and builds a `GeneratedSource` for each. The schema is a `z.looseObject` and the export shape is `verbatim`.
- `STEP_UP_SOURCE`: a fixed source. It reads `shared/authorization-keys.generated.yaml`, validates it with `stepUpDocumentSchema`, and writes the generated step-up TypeScript file in `src/kernel/` (export `stepUpWindowData`).
- `collectSources()`: gathers every source in this order: registry entries that have `generate`, module `rules.yaml` sources, `STEP_UP_SOURCE`, then module-block sources.
- `writeGenerated(entry)`: parses the YAML, validates it with the schema, renders it with `renderGenerated`, formats it with the repo's config, and writes or checks it.

The module's top-level code calls `writeSchemas()`, then writes every collected source, with `failScript` as the error handler.

## Relationships
- `src/infrastructure/config/shared-rules/registry.ts` supplies `SHARED_RULES`, the source of schemas and optional `generate` specs.
- `generate-spec.ts` supplies the `GenerateSpec` type.
- `jobs.ts`, `rate-limits.ts` and `step-up.ts` supply `jobsBlockSchema`, `rateLimitsBlockSchema` and `stepUpDocumentSchema`.
- `src/kernel/permissions.ts` supplies `rolesDocumentSchema`.
- `scenarios/personas-schema.ts` supplies `personasSchema`.
- `scripts/contracts/generated-file.ts` supplies `writeOrCheck`, which does the write or the `--check` comparison.
- `scripts/contracts/shared-rules-render.ts` supplies `renderGenerated`, which produces the TypeScript text.
- `scripts/modules-on-disk.ts` supplies `MODULES_ROOT`, `REPO_ROOT` and `modulesWith`, used to discover modules.
- `scripts/scaffold/format-text.ts` supplies `formatWithRepoConfig`.
- `scripts/fail-script.ts` supplies `failScript`, which handles errors from the async chain.
- `tests/unit/scripts/contracts/personas-bundle.test.ts` and `src/infrastructure/config/fields.ts` are graph neighbors, but nothing in this file shows a direct interaction with them.

## Notes
- Modules are discovered from disk, not listed. Only the registry, the roles and personas schemas, and `STEP_UP_SOURCE` are named explicitly.
- `writeSchemas()` runs synchronously before the async TypeScript generation starts.
- Module block schemas are wrapped in `z.looseObject`, so the rest of the module's descriptor YAML is not validated here. The code comment says that belongs to `module-descriptor.ts`.
- YAML syntax errors surface from `yaml`'s `parse`, which names the line. Schema errors surface from `schema.parse`.
- Stale-file messages point users to `npm run regenerate`.
