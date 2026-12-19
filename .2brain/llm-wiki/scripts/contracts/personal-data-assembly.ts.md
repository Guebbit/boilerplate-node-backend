---
source: scripts/contracts/personal-data-assembly.ts
generated_at: 2026-12-19T04:28:55.917897+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/personal-data-assembly.ts

## Purpose
Builds the schema for the `POST /account/export` data export from declarations that each module makes in its own `openapi.yaml` under `x-personal-data`. The account module's `openapi.yaml` holds only a stub of `AccountExportResponse` (`exportedAt`, `profile`). This file adds one property per declared section to the staged copy of that stub. Removing a module removes its section, so no hand-maintained list exists. The core logic is pure (text and declarations in, text out), and the caller handles disk I/O.

## Key elements
- `PersonalDataSection` (interface): one declared section, with `module`, `key` (the property name), `required`, and `schema`. The schema's `$ref`s are already retargeted.
- `readPersonalDataSections(modulesRoot, modules)`: reads each module's fragment from disk with `readModuleFragment`. It skips modules that have no `openapi.yaml`. It returns the `x-personal-data` entries in module order, and `required` defaults to `true`.
- `assemblePersonalData(ownerText, sections)`: parses the owner's YAML and finds `components.schemas.AccountExportResponse`. It adds each section to `properties`, and also to `required` when the section is required. It returns the YAML with `lineWidth: 0` and `indent: 4`. It throws if the stub is missing, if `properties` or `required` is missing or the wrong type, or if two modules declare the same key.
- `stageExportSchema(stagedModulesRoot, modulesRoot, modules)`: the entry point the bundler calls. It reads declarations from the real modules and rewrites the `account` module's `openapi.yaml` in the staged tree in place. It does nothing if the staged tree has no `account` file.
- `retarget` (internal): rewrites in-file `$ref`s (`#/...`) to `../<module>/openapi.yaml#/...` so they still resolve after the schema is copied into the owner's document. Cross-file refs are left unchanged.
- `EXPORT_OWNER` (`'account'`) and `EXPORT_SCHEMA` (`'AccountExportResponse'`): the constants that identify the stub.

## Relationships
- `./fragments`: supplies `readModuleFragment`, which parses a module's `openapi.yaml` including its `x-personal-data` key.
- `./openapi-bundle`: the bundler that calls `stageExportSchema`, after it has copied the fragments into a staged tree.
- `tests/unit/scripts/contracts/personal-data-assembly.test.ts`: the unit test for this module.

## Notes
- Declarations are read directly from disk rather than through `redocly bundle`. Redocly only follows `$ref` chains, so it cannot see a top-level key that nothing references.
- `retarget` assumes every fragment sits at the same depth, which is why relative cross-file refs need no rewriting.
- Section order in the output follows the `modules` order.
- `stageExportSchema` takes declarations from the real modules but writes only to the staged copy.
- Parsing and re-serialising with `yaml`'s `parseDocument` keeps the document structure, and the output is re-indented to 4 spaces.
