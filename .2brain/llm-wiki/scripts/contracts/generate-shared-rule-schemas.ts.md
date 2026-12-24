---
source: scripts/contracts/generate-shared-rule-schemas.ts
source_sha256: dbb9a3646bd05177fbca4e9f41b5f8998521a4f62fe327648b9d4d1190a3ba1c
context_sha256: b1bc3cfefb7a0bef8c8532c6f56e3cc29cd119d3b0eba39b3ede313985c025ff
generated_at: 2026-12-24T23:20:45.505760+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-shared-rule-schemas.ts

## Purpose
This is the script behind `npm run regenerate` for shared rules. It does two jobs. First, it exports each rules file's Zod schema as a committed JSON Schema, so the PHP twin can validate without Zod. Second, it generates `as const` TypeScript data files from YAML rules, so the code imports committed constants and doesn't read YAML at runtime. With `--check`, `writeOrCheck` reports stale files instead of rewriting them.

## Key elements
- `SHARED_DIRECTORY`: the `shared/` folder under `REPO_ROOT`. JSON Schemas are written under it.
- `SCHEMA_EXPORTS`: a list of `[folder, name, schema]` tuples. It holds every `SHARED_RULES` entry under `rules`, plus `authorization-roles` (`rolesDocumentSchema`) and `personas` (`personasSchema` under `scenarios`).
- `writeSchemas()`: converts each schema with `z.toJSONSchema` and writes `shared/<folder>/schemas/<name>.generated.schema.json`.
- `GeneratedSource`: an interface of `{ source YAML path, schema, spec: GenerateSpec }`.
- `loadModuleSource(moduleName)`: dynamically imports `src/modules/<m>/rules.schema.ts` and reads its `rulesSchema` and `rulesGenerate`. It targets `rules.yaml`.
- `camelCaseOf`: turns kebab-case module names into camelCase.
- `ModuleBlock` / `MODULE_BLOCKS`: a table of the `module.yaml` data blocks, `rateLimits` and `jobs`. Each row has its schema, an output file name written in the module's folder, an export name and a description. Adding a block means adding a row.
- `collectBlockSources(block)`: for each module whose `module.yaml` contains the block key, builds a `GeneratedSource`. It uses a `verbatim` export and a loose object schema.
- `STEP_UP_SOURCE`: a hard-coded source. It reads `shared/authorization-keys.generated.yaml` and writes a generated file in `src/kernel/` that exports `stepUpWindowData`.
- `collectSources()`: gathers all sources in this order: registry entries that have `generate`, module `rules.yaml` files, `STEP_UP_SOURCE`, then the module blocks.
- `writeGenerated(entry)`: parses the YAML, validates it with the schema, renders it, formats it, and writes or checks the result.
- The module body runs `writeSchemas()`, then writes every generated source, and passes any error to `failScript`.

## Relationships
- `src/infrastructure/config/shared-rules/registry.ts` supplies `SHARED_RULES`. Each entry has a schema and an optional `generate` spec, and may have a `file`.
- `generate-spec.ts` supplies the `GenerateSpec` type.
- `jobs.ts`, `rate-limits.ts` and `step-up.ts` supply `jobsBlockSchema`, `rateLimitsBlockSchema` and `stepUpDocumentSchema`.
- `src/kernel/permissions.ts` supplies `rolesDocumentSchema`. `scenarios/personas-schema.ts` supplies `personasSchema`.
- `scripts/contracts/shared-rules-render.ts` provides `renderGenerated`, which produces the TypeScript text.
- `scripts/contracts/generated-file.ts` provides `writeOrCheck`, which handles writing and `--check`.
- `scripts/modules-on-disk.ts` provides `MODULES_ROOT`, `REPO_ROOT` and `modulesWith`, which discovers modules.
- `scripts/scaffold/format-text.ts` provides `formatWithRepoConfig`, which formats the output with the repo's config.
- `scripts/fail-script.ts` provides `failScript`, the error handler.
- `tests/unit/scripts/contracts/personas-bundle.test.ts` and `src/infrastructure/config/fields.ts` are listed as graph neighbors. This file shows no direct use of either.

## Notes
- The personas and roles schemas are listed here and not in the registry. Infrastructure must not import `scenarios/`, and the kernel loads the roles schema at boot.
- Module discovery is by file presence, so modules aren't listed by hand.
- Step-up windows live in the permission keys document, so they aren't in the registry (which covers `shared/rules/<name>.yaml` only).
- The module block schemas are loose objects. The rest of `module.yaml` is validated by `module-descriptor.ts`.
- The YAML is validated with `schema.parse` before rendering, and a YAML syntax error throws.
- All output is written or checked through `writeOrCheck`, and its stale-file message tells the user to run `npm run regenerate`.
