---
source: tests/unit/scripts/scaffold/plan.test.ts
source_sha256: 5be11b184cadaa2cc907f04db2525c5071367a981544788619da9840f65a794f
context_sha256: e345c2349b7779e7b0c58c82c876577d35883adbe054474a1150bd8924ec90b9
generated_at: 2026-12-14T14:17:18.568465+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/scaffold/plan.test.ts

## Purpose
Unit tests for `planModule` and `collidingSchemas` from the scaffold planner. They pin down what a module scaffold writes: the file list, the `--no-audit` switch, and the generated text that other checks read (descriptor YAML, authorization and OpenAPI fragments, docs page, audit rules).

## Key elements
- `OPTIONS`: a plain `ScaffoldOptions` fixture (`field-notes`, tier `core`, summary `"It's a note."`, audit on, regenerate off).
- `contentOf(options, file)`: helper that returns one planned file's content, matched by repo path or by path relative to the planned module folder. It throws if the file isn't in the plan.
- `labels(locale, labelled)`: helper that plans with a set of already-labelled fields and returns the parsed locale JSON for that language.
- `describe('planModule')`:
  - exact ordered list of 33 planned paths (module files, controllers, YAML declarations, audit files, unit/integration/contract tests, and the module's docs page);
  - locale files label only the fields no dictionary labels yet, in `en` and `it`;
  - the module manifest registers the `locales` folder;
  - every path falls inside the module folder or the docs page;
  - `audit: false` drops `audit.ts`, `rules.yaml` and the pre-rendered generated rules file, and removes `recordAudit`/`AuditActions` from the CRUD service. The `context: CallerContext` parameter stays.
- `describe('the audit rules')`: the rules YAML lists 4 audit actions, and each appears in the pre-rendered generated rules file.
- `describe('the generated module.yaml')`: the generated descriptor parses with the strict `moduleDescriptorSchema`. The quote in the summary survives, tags are `['tier:core']`, `dependsOn` is empty. It also parses with `--no-audit`.
- `describe('the generated declarations')`:
  - the authorization YAML has read/create/update/delete rules on `FieldNote`, all owned by `field-notes`, bundled in one `FieldNoteManagement` set.
  - the OpenAPI fragment has six operation IDs and the `ReplaceFieldNoteRequest` and `UpdateFieldNoteRequest` schemas.
  - `FieldNote` requires `actions`, and `FieldNoteActions` requires `update` and `delete`.
  - The docs page starts with `type: concept` / `audience: [developer]` front-matter.
  - The docs page orders lead, module-graph start marker, permissions start marker, then `## Read next`.
  - The docs page keeps the module-graph start and end markers that `regenerate` fills.
- `describe('collidingSchemas')`: for module `users`, returns the schemas (`User`, `UserActions`) that another module already declares, and `[]` when none do.

## Relationships
- `scripts/scaffold/plan.ts`: the code under test (`planModule`, `collidingSchemas`).
- `scripts/scaffold/options.ts`: supplies the `ScaffoldOptions` type for the fixtures.
- `scripts/docs/module-descriptor.ts`: supplies `moduleDescriptorSchema`, used to check that the generated descriptor YAML is valid.
- Uses the `yaml` package to parse the generated YAML.

## Notes
- The first-line comment marks the `docs/…` strings as checker inputs, not citations.
- The test file doesn't import describe/it/expect, so it relies on globals from the test runner.
- The file-list assertion is order-sensitive, so adding or reordering planned files breaks it.
