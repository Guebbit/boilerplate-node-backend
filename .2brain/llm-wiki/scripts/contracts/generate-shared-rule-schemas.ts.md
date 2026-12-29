---
source: scripts/contracts/generate-shared-rule-schemas.ts
source_sha256: dbb9a3646bd05177fbca4e9f41b5f8998521a4f62fe327648b9d4d1190a3ba1c
context_sha256: a54f4fba7ab1fa6ed5891921ed3d2465bfca1887e003ed9805076b223833060a
generated_at: 2026-12-29T05:04:55.376429+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-shared-rule-schemas.ts

## Purpose
This is the script behind `npm run regenerate` for the shared rules files. It does two jobs. It exports each rules file's Zod schema as a committed JSON Schema, so the PHP twin, which has no Zod, can validate with any JSON Schema library. It also generates committed `as const` TypeScript from rules YAML, so the code imports constants instead of reading the YAML at runtime. With `--check` it reports stale files instead of rewriting them.

## Key elements
- `SHARED_DIRECTORY`: the `shared/` folder under `REPO_ROOT`. JSON Schemas are written under it.
- `SCHEMA_EXPORTS`: the list of `[folder, name, schema]` triples to export. It holds every `SHARED_RULES` entry (folder `rules`), `authorization-roles` (from `rolesDocumentSchema`) and `personas` (from `personasSchema`, folder `scenarios`).
- `writeSchemas()`: converts each schema with `z.toJSONSchema` and writes `shared/<folder>/schemas/<name>.generated.schema.json` through `writeOrCheck`.
- `GeneratedSource`: an interface with `{ source, schema, spec }`. It describes a YAML file, the Zod schema that checks it, and the `GenerateSpec` that says what to write.
- `loadModuleSource(moduleName)`: dynamically imports `src/modules/<m>/rules.schema.ts` and reads its `rulesSchema` and `rulesGenerate` exports.
- `camelCaseOf`: turns a kebab-case folder name into camelCase.
- `ModuleBlock` and `MODULE_BLOCKS`: a table of data blocks that a module's `module.yaml` may carry. There are two rows:
  - `rateLimits` writes `rate-limits.generated.ts` and exports `<camel>RateLimitData`.
  - `jobs` writes `jobs.generated.ts` and exports `<camel>JobData`.
- `collectBlockSources(block)`: for each module with a `module.yaml` that contains the block's key, it builds a `GeneratedSource`. The schema is a `z.looseObject` and the spec uses the `verbatim` shape.
- `STEP_UP_SOURCE`: a hard-coded source. It reads the `stepUp` field of `shared/authorization-keys.generated.yaml` and writes `src/kernel/step-up.generated.ts`, exporting `stepUpWindowData`.
- `collectSources()`: gathers all sources in this order: registry entries that have `generate`, module `rules.yaml` files, `STEP_UP_SOURCE`, then module blocks.
- `writeGenerated(entry)`: parses the YAML, validates it with the entry's schema, renders it, formats it, and calls `writeOrCheck`.
- The module-level tail runs `writeSchemas()`, then `collectSources()`, then `writeGenerated` for every source. Any failure goes to `failScript`.

## Relationships
- `scripts/contracts/generated-file.ts`: `writeOrCheck` does the write-or-check for both the JSON Schemas and the generated TypeScript.
- `scripts/contracts/shared-rules-render.ts`: `renderGenerated` turns a source, spec and validated document into TypeScript text.
- `scripts/fail-script.ts`: `failScript` is the top-level `.catch` handler.
- `scripts/modules-on-disk.ts`: supplies `MODULES_ROOT`, `REPO_ROOT` and `modulesWith`, which discovers modules that have `rules.yaml` or `module.yaml`.
- `scripts/scaffold/format-text.ts`: `formatWithRepoConfig` formats the generated TypeScript with the repo's own config before it is written or compared.
- `src/infrastructure/config/shared-rules/registry.ts`: `SHARED_RULES` supplies each rules file's schema, optional `file` name and optional `generate` spec.
- `src/infrastructure/config/shared-rules/generate-spec.ts`: the `GenerateSpec` type, imported as a type only.
- `src/infrastructure/config/shared-rules/jobs.ts`, `rate-limits.ts` and `step-up.ts`: provide `jobsBlockSchema`, `rateLimitsBlockSchema` and `stepUpDocumentSchema`.
- `src/kernel/permissions.ts`: provides `rolesDocumentSchema`.
- `scenarios/personas-schema`: provides `personasSchema`.
- `src/infrastructure/config/fields.ts`: listed as a graph neighbor, but this file does not import it directly.
- `tests/unit/scripts/contracts/personas-bundle.test.ts`: listed as a neighbor, but this file shows no direct interaction with it.

## Notes
- Zod 4's `z.toJSONSchema` does the JSON Schema export.
- `personasSchema` and `rolesDocumentSchema` are listed here and not in the registry. The code gives the reason: infrastructure must not import `scenarios/`, and the kernel loads the roles schema at boot.
- To add a new module data block, add one row to `MODULE_BLOCKS`. No new collector is needed.
- The module-block schema is deliberately loose, because the rest of the descriptor belongs to `module-descriptor.ts`.
- A YAML syntax error from `yaml`'s `parse` throws and names the line. The script then fails through `failScript`.
- Module-owned rules are discovered by directory, not listed. Each module needs `rules.yaml` and a `rules.schema.ts` that exports `rulesSchema` and `rulesGenerate`.
