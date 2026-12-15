---
source: scripts/contracts/generate-shared-rule-schemas.ts
source_sha256: dbb9a3646bd05177fbca4e9f41b5f8998521a4f62fe327648b9d4d1190a3ba1c
context_sha256: b1bc3cfefb7a0bef8c8532c6f56e3cc29cd119d3b0eba39b3ede313985c025ff
generated_at: 2026-12-14T10:01:35.333936+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/generate-shared-rule-schemas.ts

## Purpose
A `tsx` script, run as part of `npm run regenerate`, that derives two kinds of committed artifacts from the shared rules files. The first is a JSON Schema for each rules file's Zod schema, so the PHP twin can validate without Zod. The second is generated TypeScript with `as const` data (written to `*.generated.ts` files), so code imports values instead of reading YAML at runtime. With `--check`, a stale file is reported instead of rewritten. Module-owned rules and `module.yaml` data blocks are discovered from disk, not listed by hand.

## Key elements
- `SHARED_DIRECTORY`: the `shared/` folder under the repo root, where the JSON Schemas are written.
- `SCHEMA_EXPORTS`: the list of `[folder, name, schema]` triples to export. It holds every `SHARED_RULES` entry under `rules`, plus `authorization-roles` (`rolesDocumentSchema`) and `personas` (`personasSchema`, under `scenarios`). The last two are listed here because infrastructure must not import them.
- `writeSchemas()`: for each triple, converts the schema with `z.toJSONSchema` (Zod 4) and writes `shared/<folder>/schemas/<name>.generated.schema.json` through `writeOrCheck`.
- `GeneratedSource`: an interface giving a YAML `source` path, the Zod `schema` it is checked against, and the `GenerateSpec` saying what to write.
- `loadModuleSource(moduleName)`: dynamically imports `src/modules/<m>/rules.schema.ts` and reads its `rulesSchema` and `rulesGenerate`. It returns a source for `rules.yaml`.
- `camelCaseOf`: turns a kebab-case folder name into camelCase.
- `ModuleBlock` and `MODULE_BLOCKS`: a table of the data blocks a `module.yaml` may carry (`rateLimits` and `jobs`). Each row gives the schema, output file name, export name, and docblock. A new block is one new row.
- `collectBlockSources(block)`: finds modules whose `module.yaml` contains the block's key and builds a `verbatim` spec for each. Its schema is `z.looseObject`, so other descriptor fields are ignored.
- `STEP_UP_SOURCE`: the step-up windows, read from `shared/authorization-keys.generated.yaml` and written to a generated TypeScript file under `src/kernel/` as `stepUpWindowData`.
- `collectSources()`: gathers every source to generate from. In order, these are registry entries that have a `generate` spec, module `rules.yaml` files, `STEP_UP_SOURCE`, then the module blocks.
- `writeGenerated(entry)`: parses the YAML, validates it with the schema, renders it with `renderGenerated`, formats the result with the repo's Prettier config, and calls `writeOrCheck`.

The script runs `writeSchemas()` and then generates all TypeScript sources. Any error goes to `failScript`.

## Relationships
- `src/infrastructure/config/shared-rules/registry.ts`: supplies `SHARED_RULES`, which provides both schemas and `generate` specs.
- `src/infrastructure/config/shared-rules/generate-spec.ts`: defines the `GenerateSpec` type.
- `src/infrastructure/config/shared-rules/jobs.ts` and `rate-limits.ts`: supply `jobsBlockSchema` and `rateLimitsBlockSchema` for `MODULE_BLOCKS`.
- `src/infrastructure/config/shared-rules/step-up.ts`: supplies `stepUpDocumentSchema`.
- `src/kernel/permissions.ts`: supplies `rolesDocumentSchema`.
- `scenarios/personas-schema.ts`: supplies `personasSchema`.
- `scripts/contracts/shared-rules-render.ts`: `renderGenerated` produces the TypeScript text.
- `scripts/contracts/generated-file.ts`: `writeOrCheck` does the write-or-compare step.
- `scripts/modules-on-disk.ts`: supplies `MODULES_ROOT`, `REPO_ROOT`, and `modulesWith` for module discovery.
- `scripts/scaffold/format-text.ts`: `formatWithRepoConfig` formats the generated TypeScript.
- `scripts/fail-script.ts`: the error handler for the final promise chain.
- `tests/unit/scripts/contracts/personas-bundle.test.ts` and `src/infrastructure/config/fields.ts` are graph neighbors. This file does not import either.

## Notes
- Every `writeOrCheck` call passes `npm run regenerate` as the command to run when a file is stale.
- The YAML is parsed with `yaml`, which throws on a syntax error and names the line. Zod then validates the parsed document before anything is rendered.
- The step-up source is listed separately because the registry covers only `shared/rules/<name>.yaml`.
- The `--check` flag is described in the header comment. The file's visible code does not read it, so `writeOrCheck` presumably handles it.
