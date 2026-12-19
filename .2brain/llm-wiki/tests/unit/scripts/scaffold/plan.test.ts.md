---
source: tests/unit/scripts/scaffold/plan.test.ts
generated_at: 2026-12-19T04:50:34.162834+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/scaffold/plan.test.ts

## Purpose
Unit tests for `planModule` and `collidingSchemas`, which decide what a module scaffold writes. The tests check the planned file list, the `--no-audit` switch, and the generated text that other checks consume. That text is the module descriptor YAML the descriptor schema parses, the authorization and OpenAPI fragments, the audit rules, and the docs page.

## Key elements
- `OPTIONS`: the baseline `ScaffoldOptions`. It uses name `field-notes`, tier `core`, the summary `"It's a note."` (the quote is deliberate), `audit: true` and `regenerate: false`.
- `contentOf(options, file)`: returns the planned content for a path. It matches either the path relative to the module folder or a full repo path. It throws if the file isn't planned.
- `labels(locale, labelled)`: calls `planModule(OPTIONS, new Set(labelled))` and returns the parsed `locales/<locale>.json`.
- `describe('planModule')`:
  - The exact ordered list of 33 planned paths. These cover the module folder, its unit, integration and contract tests, and a docs page under `docs/modules/`.
  - The dictionaries label only fields that no dictionary labels yet, in `en` and `it`.
  - The module manifest (`module.ts`) registers the `locales` folder.
  - Every write lands inside `src/modules/field-notes/` or the docs page.
  - `audit: false` drops `audit.ts`, `rules.yaml` and the pre-rendered rules file. It also removes `recordAudit` and `AuditActions` from the planned `services/crud.ts`, which keeps `context: CallerContext`.
- `describe('the audit rules')`: the planned `rules.yaml` lists 4 audit actions, and each one appears in the pre-rendered rules file.
- `describe('the generated module descriptor')`: the planned descriptor YAML parses against `moduleDescriptorSchema`, with and without audit. It checks the summary, the `tier:core` tag and an empty `dependsOn`.
- `describe('the generated declarations')`:
  - `authorization.yaml` has one rule per action (`read`, `create`, `update`, `delete` on `FieldNote`) and a `FieldNoteManagement` set.
  - `openapi.yaml` has six operation ids and the `Replace…Request` and `Update…Request` schemas.
  - `FieldNote.required` includes `actions`, and `FieldNoteActions.required` is `['update','delete']`.
  - The docs page starts with front-matter (`type: concept`, `audience: [developer]`). Its section order is lead, module-graph markers, permissions markers, then `## Read next`. It keeps the `module-graph:field-notes` start and end markers.
- `describe('collidingSchemas')`: for the name `users`, it returns the planned schema names that already exist in the given set (`User`, `UserActions`). It returns `[]` when the set is empty.

## Relationships
- `scripts/scaffold/plan.ts`: the unit under test. The tests use `planModule` (which returns `{ files: {path, content}[], names }`) and `collidingSchemas`.
- `scripts/scaffold/options.ts`: supplies the `ScaffoldOptions` type for the fixtures.
- `scripts/docs/module-descriptor.ts`: `moduleDescriptorSchema` is used to check that the generated descriptor YAML is valid under the strict schema.
- The `yaml` package parses the generated YAML.

## Notes
- The first-line comment marks the `docs/…` strings in this file as checker inputs and not real citations.
- The file-list test is order-sensitive and hard-codes every path. Adding or reordering scaffold outputs requires updating it.
- The pre-rendered rules check turns `'value'` into `"value"`, so it expects double-quoted strings in that output.
