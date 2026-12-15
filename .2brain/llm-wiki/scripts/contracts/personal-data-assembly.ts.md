---
source: scripts/contracts/personal-data-assembly.ts
source_sha256: 04e476c20353a2441aa83459041ad3e45d8d71092bc78205a770dae32fe3a8c0
context_sha256: 9c32fecb653b3830560d907166136c15c501f28ff8515af1f250f15436583bfe
generated_at: 2026-12-14T10:03:34.392265+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/personal-data-assembly.ts

## Purpose

Builds the schema for the data export (`POST /account/export`) from what each module declares about its own section. Modules list their contributions under an `x-personal-data` key in their own `openapi.yaml`. This file adds one property per declared section to the `AccountExportResponse` stub in the `account` module's staged OpenAPI file (`src/modules/account/openapi.yaml`), so removing a module also removes its section and no hand-maintained list is needed. The assembly step is pure (text and declarations in, text out). Only `stageExportSchema` touches the disk.

## Key elements

- `PersonalDataSection` (interface): one declared section, with `module`, `key` (the property name in the export), `required`, and `schema` (its `$ref`s still relative to the declaring module's file).
- `readPersonalDataSections(modulesRoot, modules)`: reads each module's `openapi.yaml` via `readModuleFragment`, skipping modules with no file. It returns the sections from `x-personal-data` in module order. `required` defaults to `true`, and each schema is passed through `retarget`.
- `retarget` (internal): rewrites in-file `$ref`s (`#/...`) to `../<module>/openapi.yaml#/...`, so they still resolve once the schema is copied into the owner's document. Cross-file refs are left unchanged.
- `assemblePersonalData(ownerText, sections)`: parses the owner's YAML, finds `components.schemas.AccountExportResponse`, and adds each section to its `properties`. Sections marked required are also appended to its `required` list. It returns the YAML re-serialized with 4-space indent and no line wrapping.
- `stageExportSchema(stagedModulesRoot, modulesRoot, modules)`: the entry point used by the bundler. It reads declarations from the real modules and rewrites the `account` module's `openapi.yaml` in the staged copy in place. It does nothing if the staged tree has no `account` module.
- `EXPORT_OWNER` (`'account'`) and `EXPORT_SCHEMA` (`'AccountExportResponse'`): internal constants naming the owning module and the stub schema.

## Relationships

- `./fragments`: provides `readModuleFragment`, which `readPersonalDataSections` uses to load and parse each module's fragment.
- `openapi-bundle.ts`: the caller. The `stageExportSchema` doc comment calls it "the one call the OpenAPI bundler makes".
- `tests/unit/scripts/contracts/personal-data-assembly.test.ts`: unit tests for this module.

## Notes

- Declarations are read from disk instead of through `redocly bundle`. Redocly only follows `$ref` chains, so it cannot see a top-level key that nothing points at.
- `assemblePersonalData` throws in three cases: the stub schema is missing, the stub lacks `properties` or `required` (map and sequence), or two modules declare the same section key.
- Declarations come from the real `modulesRoot`, but the rewrite goes to the staged copy. The staged copy's account `openapi.yaml` is the text that gets completed.
- `retarget` assumes every fragment sits at the same depth. That is why cross-file relative refs stay valid after the copy.
- Section order in the output follows the `modules` argument. Within one module it follows the order of keys under `x-personal-data`.
