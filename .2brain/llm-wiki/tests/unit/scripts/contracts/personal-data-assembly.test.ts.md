---
source: tests/unit/scripts/contracts/personal-data-assembly.test.ts
source_sha256: e582d67f5dd6ec319250bd0d7719484b55b515f74c9b6820f6aabd56e10bf1f9
context_sha256: 0f4524cc3e11c66286354700fded0174ebf50f2f57ff8f8734946d7a23ebf016
generated_at: 2026-12-14T09:23:15.260160+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/personal-data-assembly.test.ts

## Purpose
Unit tests for `scripts/contracts/personal-data-assembly.ts`. That module assembles the account module's export schema (`AccountExportResponse` in the owner module's `openapi.yaml`) from `x-personal-data` sections declared by other modules' OpenAPI files. The tests cover the pure assembly step, reading sections from disk, and staging the rewritten owner file.

## Key elements
- `OWNER` — fixture YAML for the owner's stub: an `AccountExportResponse` object with a required `exportedAt` string.
- `section(over)` — builds a `PersonalDataSection` (default: module/key `widgets`, required, array of `$ref` to the widgets module's `openapi.yaml#/components/schemas/Widget`), with overrides.
- `stubOf(text)` — parses YAML and returns the `AccountExportResponse` schema for assertions.
- `describe('assemblePersonalData')` checks that:
  - A declared section becomes a property, and a required one is added to `required`.
  - An optional section is added as a property but not to `required`.
  - With no sections, the result matches the original stub in meaning.
  - A key declared by two modules throws (`"widgets" is declared twice — the second is gadgets`).
  - An owner YAML with no stub throws (`declares no`).
- `describe('readPersonalDataSections and stageExportSchema')` builds a temp directory in `beforeEach` with an `account` module and a `widgets` module, each holding an `openapi.yaml`, and removes it in `afterEach`. The `widgets` file declares `widgets` and an optional `gizmos`. It checks that:
  - Sections are read in module order, `required` defaults to `true`, and a missing module (`missing`) is skipped.
  - An in-file `$ref` (`#/components/...`) is rewritten to point at the declaring module's `openapi.yaml`. A cross-file ref is left untouched.
  - `stageExportSchema(root, root, ['account','widgets'])` rewrites the owner's `openapi.yaml`, giving properties `exportedAt, widgets, gizmos`.
  - `stageExportSchema` does not throw when the tree has no `account` owner.

## Relationships
Imports `assemblePersonalData`, `readPersonalDataSections`, `stageExportSchema` and the `PersonalDataSection` type from `scripts/contracts/personal-data-assembly.ts`, the only module under test. It uses `yaml` to parse output, and `node:fs`, `node:os` and `node:path` for the temp tree.

## Notes
- The `stageExportSchema` test passes the same `root` as both tree arguments. The parameter meanings are not visible in this file.
- Every test uses a fresh temp directory, so tests don't share state.
