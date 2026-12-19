---
source: scripts/contracts/generate-shared-rule-schemas.ts
generated_at: 2026-12-19T04:28:42.850918+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-shared-rule-schemas.ts

## Purpose
A `tsx` script, run as part of `npm run regenerate`, that derives two kinds of committed artifacts from the shared rules files. The first is a JSON Schema for each rules file's Zod schema, which a PHP twin can validate against with any JSON Schema library. The second is a `*.generated.ts` file of `as const` TypeScript for rules files that type a union or hold plain numbers, so code imports it instead of reading the YAML. With `--check`, it reports stale files instead of rewriting them.

## Key elements
- `SHARED_DIRECTORY`: `<repo>/shared`, the folder the JSON Schemas are committed under.
- `GeneratedSource` (interface): a rules file to generate TypeScript from. It holds the repo-relative YAML `source`, the Zod `schema` that checks it, and the `GenerateSpec` saying what to write and where.
- `SCHEMA_EXPORTS`: the list of `[folder, name, schema]` entries to export. It contains every `SHARED_RULES` entry (folder `rules`), plus `authorization-roles` (`rolesDocumentSchema`, folder `rules`) and `personas` (`personasSchema`, folder `scenarios`).
- `writeSchemas()`: for each entry, runs `z.toJSONSchema(schema)` and writes or checks `shared/<folder>/schemas/<name>.generated.schema.json`.
- `loadModuleSource(moduleName)`: dynamically imports a module's `rules.schema.ts` and reads its `rulesSchema` and `rulesGenerate` exports. The YAML source it targets is the module's `rules.yaml`.
- `camelCaseOf()`: turns a kebab-case folder name into camelCase.
- `ModuleBlock` / `MODULE_BLOCKS`: a table of the blocks a module's `module.yaml` can carry as data. The `rateLimits` row writes a `rate-limits.generated.ts` file and the `jobs` row writes a `jobs.generated.ts` file, each in the module's folder. Each row has its own schema, export name and description. Adding a block means adding one row.
- `collectBlockSources(block)`: for each module whose `module.yaml` declares the block's key, builds a `GeneratedSource`. It uses a `verbatim` export of that field and a loose object schema, so the rest of the descriptor is left unchecked.
- `STEP_UP_SOURCE`: a hard-coded source. It reads `shared/authorization-keys.generated.yaml` and writes `src/kernel/step-up.generated.ts` (a generated output file) with `stepUpWindowData`, using `stepUpDocumentSchema`.
- `collectSources()`: gathers every source in this order: registry entries that have `generate`, module `rules.yaml` sources, `STEP_UP_SOURCE`, then the module block sources.
- `writeGenerated(entry)`: parses the YAML, validates it with the entry's schema, renders it with `renderGenerated`, formats it with the repo's formatter config, and writes or checks the result.

At the bottom, the script calls `writeSchemas()`, then writes all generated TypeScript in parallel, and sends any error to `failScript`.

## Relationships
- `scripts/contracts/generated-file.ts`: supplies `writeOrCheck`, which does the write-or-compare (`--check`) step for both the JSON Schemas and the TypeScript.
- `scripts/contracts/shared-rules-render.ts`: supplies `renderGenerated(source, spec, document)`, which produces the TypeScript text.
- `scripts/scaffold/format-text.ts`: supplies `formatWithRepoConfig`, so output matches the repo's formatting.
- `scripts/modules-on-disk.ts`: supplies `MODULES_ROOT`, `REPO_ROOT` and `modulesWith()`, which discovers modules that have a `rules.yaml` or `module.yaml`.
- `scripts/fail-script.ts`: supplies `failScript`, the error handler for the whole run.
- `src/infrastructure/config/shared-rules/registry.ts`: supplies `SHARED_RULES`, which is the source for both the schema exports and the registry-driven TypeScript generation.
- `src/infrastructure/config/shared-rules/generate-spec.ts`: supplies the `GenerateSpec` type.
- `src/infrastructure/config/shared-rules/jobs.ts` and `src/infrastructure/config/shared-rules/rate-limits.ts`: supply `jobsBlockSchema` and `rateLimitsBlockSchema` for `MODULE_BLOCKS`.
- `src/infrastructure/config/shared-rules/step-up.ts`: supplies `stepUpDocumentSchema`.
- `src/kernel/permissions.ts`: supplies `rolesDocumentSchema`.
- `scenarios/personas-schema.ts`: supplies `personasSchema`.
- `src/infrastructure/config/fields.ts` and `tests/unit/scripts/contracts/personas-bundle.test.ts` are graph neighbors, but this file does not use them directly.

## Notes
- The roles and personas schemas are listed here instead of in the registry because infrastructure must not import `scenarios/`. The roles schema lives in the kernel, which loads it at boot.
- The step-up source is also listed here because it sits in the permission keys document, not in `shared/rules/<name>.yaml`.
- A registry entry's YAML path is `shared/rules/${entry.file ?? `${name}.yaml`}`.
- YAML syntax errors are thrown by `yaml`'s `parse`, which names the line. Schema validation failures also reach `failScript`.
- The regenerate command shown in stale-file messages is `npm run regenerate`.
- Docs: `docs/understand/shared-rules.md#_3-·-layout`.
