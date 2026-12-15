---
source: tests/unit/scripts/contracts/personal-data-assembly.test.ts
source_sha256: e582d67f5dd6ec319250bd0d7719484b55b515f74c9b6820f6aabd56e10bf1f9
context_sha256: 0f4524cc3e11c66286354700fded0174ebf50f2f57ff8f8734946d7a23ebf016
generated_at: 2026-12-14T14:08:44.773721+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/contracts/personal-data-assembly.test.ts

## Purpose
Unit tests for `scripts/contracts/personal-data-assembly`, which builds the account export schema. Each module can declare personal-data sections in its own `openapi.yaml` under `x-personal-data`. The assembler merges those sections into the owner's `AccountExportResponse` stub in the account module's `openapi.yaml`. The tests cover both the pure merge and the file-based reading and staging.

## Key elements
- `OWNER` — fixture YAML for the owner stub: an `AccountExportResponse` object with `exportedAt` required.
- `section(over)` — factory for a `PersonalDataSection` (default module and key `widgets`, required, array of `$ref` to the widgets module's `Widget`).
- `stubOf(text)` — parses assembled YAML and returns the `AccountExportResponse` schema, so tests can check `properties` and `required`.
- `describe('assemblePersonalData')` — pure-function tests:
  - A declared section is added as a property. It is also added to `required` when `required` is true.
  - An optional section is left out of `required`.
  - With no sections, the stub is unchanged in meaning.
  - A key declared by two modules throws `"widgets" is declared twice — the second is gadgets`.
  - An owner with no stub throws an error matching `/declares no/`.
- `describe('readPersonalDataSections and stageExportSchema')` — filesystem tests against a temp directory:
  - `beforeEach` creates a temp root with an `account` directory and a `widgets` directory, each holding an `openapi.yaml`. The widgets file declares two sections: `widgets` (required by default) and `gizmos` (`required: false`).
  - `afterEach` removes the temp root.
  - Sections are read in module order, `required` defaults to true, and a missing module (`missing`) is skipped.
  - A `#/...` in-file `$ref` is rewritten to point at the declaring module's `openapi.yaml` (a relative `../widgets/...` path). A cross-file `$ref` is left alone.
  - `stageExportSchema(root, root, ['account', 'widgets'])` rewrites the owner file so its properties become `exportedAt`, `widgets`, `gizmos`.
  - `stageExportSchema` does not throw when the tree has no `account` owner.

## Relationships
- Imports `assemblePersonalData`, `readPersonalDataSections`, `stageExportSchema` and the `PersonalDataSection` type from `scripts/contracts/personal-data-assembly.ts`, the only module under test.
- Uses the `yaml` package to parse results, and `node:fs`, `node:os` and `node:path` for the temp-directory fixtures.

## Notes
- The test calls `stageExportSchema` with the same `root` for both directory arguments. The call's argument names are not visible here, so what each argument means is not documented in this file.
- Test names use Jest-style globals (`describe`, `it`, `beforeEach`), which are not imported.
