---
source: scripts/contracts/personal-data-assembly.ts
generated_at: 2026-12-14T07:13:55.704562+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/personal-data-assembly.ts

## Purpose

Builds the schema for the data export (`POST /account/export`) from what each module declares about its own section. Modules declare sections under an `x-personal-data` key in their own `openapi.yaml`. This file adds one property per declared section to the stub `AccountExportResponse` in the owner module's (`account`) `openapi.yaml`. Removing a module therefore removes its section, with no hand-maintained list. The core logic is pure (text and declarations in, text out), and the caller owns the disk.

## Key elements

- `PersonalDataSection` (interface): one declared section, with `module`, `key`, `required`, and `schema`. The schema's `$ref`s are still relative to the declaring module.
- `readPersonalDataSections(modulesRoot, modules)`: reads each module's `openapi.yaml` through `readModuleFragment` and returns its `x-personal-data` entries as sections, in the order of `modules`. Modules without an `openapi.yaml` are skipped. `required` defaults to `true`. Schemas are passed through `retarget`.
- `retarget` (internal): rewrites in-file `$ref`s (`#/...`) to `../<module>/openapi.yaml#/...` so they still resolve once copied into the owner's document. Cross-file refs are left unchanged.
- `assemblePersonalData(ownerText, sections)`: parses the owner's YAML and adds each section to the `properties` of `components.schemas.AccountExportResponse`. Sections with `required` set are appended to that schema's `required` list. It returns the YAML string, written with 4-space indent and no line wrapping. It throws if the stub is missing, if `properties` or `required` is absent or the wrong type, or if two modules declare the same key.
- `stageExportSchema(stagedModulesRoot, modulesRoot, modules)`: the single entry point used by the bundler. It reads declarations from the real modules and rewrites the `account` module's `openapi.yaml` in the staged copy. If the staged tree has no `account` module's `openapi.yaml`, it does nothing.

## Relationships

- `./fragments`: imports `readModuleFragment`, which parses a module's `openapi.yaml` and supplies the `x-personal-data` declarations.
- `openapi-bundle.ts`: the doc comments identify the OpenAPI bundler as the caller of `stageExportSchema`.
- `tests/unit/scripts/contracts/personal-data-assembly.test.ts`: the unit test for this module.

## Notes

- The owner module (`account`) and schema name (`AccountExportResponse`) are hard-coded constants.
- Declarations are read directly from disk rather than via `redocly bundle`. The bundler follows only `$ref` chains and cannot see a top-level key that nothing references.
- Section order in the export follows the order of the `modules` argument.
- `retarget` relies on all fragments sitting at the same directory depth, which is why relative cross-file refs need no change.
- The stub must already define `properties` and `required`. The `required` list is a YAML sequence.
