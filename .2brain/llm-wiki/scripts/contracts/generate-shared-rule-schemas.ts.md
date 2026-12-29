---
source: scripts/contracts/generate-shared-rule-schemas.ts
source_sha256: dbb9a3646bd05177fbca4e9f41b5f8998521a4f62fe327648b9d4d1190a3ba1c
context_sha256: a54f4fba7ab1fa6ed5891921ed3d2465bfca1887e003ed9805076b223833060a
generated_at: 2026-12-29T05:51:31.158510+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-shared-rule-schemas.ts

## Purpose
This is the script behind `npm run regenerate`. It reads the shared rules files and produces two kinds of output. The first is a JSON Schema file for each rules file's Zod schema, so the PHP twin can validate without Zod. The second is committed `as const` TypeScript for rules files that type a union or hold plain numbers, so the TypeScript code imports that instead of reading the YAML. With `--check` it reports stale files instead of rewriting them.

## Key elements
- `SHARED_DIRECTORY`: `<repo>/shared`, the root under which schema files are written.
- `SCHEMA_EXPORTS`: the list of `[folder, name, schema]` triples to export. It holds every `SHARED_RULES` entry under `rules`, plus `authorization-roles` (`rolesDocumentSchema`, from the kernel) and `personas` (`personasSchema`, under `scenarios`). The last two are listed here because infrastructure can't import them.
- `writeSchemas()`: converts each schema with `z.toJSONSchema` and writes `shared/<folder>/schemas/<name>.generated.schema.json` through `writeOrCheck`.
- `GeneratedSource`: the shape `{ source, schema, spec }` for one YAML file that generates TypeScript.
- `loadModuleSource(moduleName)`: dynamically imports `src/modules/<m>/rules.schema.ts` and reads its `rulesSchema` and `rulesGenerate`. The source is `rules.yaml`.
- `camelCaseOf`: turns a kebab-case folder name into camelCase.
- `ModuleBlock` and `MODULE_BLOCKS`: a table of blocks that a module's `module.yaml` can carry as data. The two rows are `rateLimits` (`rate-limits.generated.ts`) and `jobs` (`jobs.generated.ts`). Adding a block means adding a row.
- `collectBlockSources(block)`: for each module with a `module.yaml` that contains the block's key, builds a source with a loose object schema and a `verbatim` export.
- `STEP_UP_SOURCE`: the step-up windows, read from `shared/authorization-keys.generated.yaml` and written to `src/kernel/step-up.generated.ts` as `stepUpWindowData`.
- `collectSources()`: gathers all sources. These are registry entries that have `generate`, discovered module `rules.yaml` files, `STEP_UP_SOURCE`, and the module blocks.
- `writeGenerated(entry)`: parses the YAML, validates it with the Zod schema, renders it, formats the result with the repo's config, and writes or checks it.

## Relationships
- `scripts/modules-on-disk.ts`: provides `MODULES_ROOT`, `REPO_ROOT` and `modulesWith`, used to discover modules.
- `scripts/contracts/generated-file.ts`: `writeOrCheck` writes each output or, in check mode, reports it as stale.
- `scripts/contracts/shared-rules-render.ts`: `renderGenerated` produces the TypeScript text from a spec and the validated document.
- `scripts/scaffold/format-text.ts`: `formatWithRepoConfig` formats the generated TypeScript.
- `scripts/fail-script.ts`: `failScript` is the `.catch` handler for the async part.
- `src/infrastructure/config/shared-rules/registry.ts`: `SHARED_RULES` supplies each rules file's schema, `file` and optional `generate` spec.
- `src/infrastructure/config/shared-rules/generate-spec.ts`: supplies the `GenerateSpec` type.
- `src/infrastructure/config/shared-rules/jobs.ts`, `rate-limits.ts` and `step-up.ts`: supply `jobsBlockSchema`, `rateLimitsBlockSchema` and `stepUpDocumentSchema`.
- `src/kernel/permissions.ts`: supplies `rolesDocumentSchema`.
- `scenarios/personas-schema`: supplies `personasSchema`.
- `src/infrastructure/config/fields.ts` and `tests/unit/scripts/contracts/personas-bundle.test.ts` are graph neighbors, but nothing in this file's visible content references them.

## Notes
- The script runs on import. `writeSchemas()` is synchronous, and `collectSources()` then writes the TypeScript files in parallel.
- A syntax error in a YAML file makes `yaml`'s `parse` throw, with the line named. A document that fails its Zod schema throws from `schema.parse`. Both surface through `failScript`.
- The step-up schema and the module-block schemas are not in the registry. The step-up document sits beside the tiers it sizes in the permission keys document, and module blocks are discovered per module.
- `collectBlockSources` wraps the block schema in `z.looseObject`, so the other keys in `module.yaml` are ignored here. Their validation belongs to `module-descriptor.ts`.
- `modulesWith` is evaluated for each `MODULE_BLOCKS` row, and each `module.yaml` is re-parsed for each row.
