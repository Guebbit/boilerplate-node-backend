---
source: scripts/contracts/personal-data-assembly.ts
source_sha256: 04e476c20353a2441aa83459041ad3e45d8d71092bc78205a770dae32fe3a8c0
context_sha256: 9c32fecb653b3830560d907166136c15c501f28ff8515af1f250f15436583bfe
generated_at: 2026-12-24T23:20:57.016332+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/personal-data-assembly.ts

## Purpose
Builds the schema for the `POST /account/export` data export from what each module declares about its own section. Modules list their sections under `x-personal-data` in their own `openapi.yaml`. This file adds one property per declared section to the `AccountExportResponse` stub in the `account` module's `openapi.yaml` (the stub keeps only `exportedAt` and `profile`). Removing a module removes its section, so no hand-maintained list exists. The assembly step is pure (text in, text out), and the caller owns the disk.

## Key elements
- `PersonalDataSection`: interface with `module`, `key`, `required`, and `schema`. The schema's `$ref`s are still relative to the declaring module's file.
- `retarget` (internal): rewrites in-file `#/...` `$ref`s to `../<module>/openapi.yaml#/...`, so the schema still resolves once it is copied into the owner's document. Cross-file refs are left alone.
- `readPersonalDataSections(modulesRoot, modules)`: reads each module's fragment via `readModuleFragment` and returns its `x-personal-data` entries, in module order. It skips modules with no `openapi.yaml`. `required` defaults to `true`.
- `assemblePersonalData(ownerText, sections)`: parses the owner's YAML and adds each section to the stub's `properties`. It also appends the key to `required` when the section is required. It returns the YAML serialized with `lineWidth: 0` and `indent: 4`.
  - Throws if the `AccountExportResponse` stub is missing.
  - Throws if the stub lacks `properties` as a map or `required` as a sequence.
  - Throws if two modules declare the same key.
- `stageExportSchema(stagedModulesRoot, modulesRoot, modules)`: the entry point the bundler calls. It reads the declarations from the real modules, then rewrites the `account` module's `openapi.yaml` in the staged copy in place. It does nothing if the staged tree has no `account` fragment.

## Relationships
- `./fragments`: supplies `readModuleFragment`, which parses each module's `openapi.yaml`, including its `x-personal-data` key.
- `openapi-bundle.ts`: the consumer. It calls `stageExportSchema` after copying fragments into the staged tree.
- `tests/unit/scripts/contracts/personal-data-assembly.test.ts`: unit tests for this module.

## Notes
- Declarations are read directly from disk rather than through `redocly bundle`. Redocly only follows `$ref` chains and cannot see a top-level key that nothing points at. The same reasoning applies to how error codes are collected.
- The `retarget` rewrite relies on every fragment sitting at the same directory depth.
- Sections are added in the order of the `modules` argument, which sets their order in the export schema.
- The owner module (`account`) and the schema name are hard-coded constants.
