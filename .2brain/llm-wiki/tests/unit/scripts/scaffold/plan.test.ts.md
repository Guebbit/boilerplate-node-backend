---
source: tests/unit/scripts/scaffold/plan.test.ts
source_sha256: 5be11b184cadaa2cc907f04db2525c5071367a981544788619da9840f65a794f
context_sha256: e345c2349b7779e7b0c58c82c876577d35883adbe054474a1150bd8924ec90b9
generated_at: 2026-12-24T04:40:11.760220+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/scaffold/plan.test.ts

## Purpose
Unit tests for the module scaffolder's planner. They check what a scaffold would write: the list of files, the `--no-audit` switch, and the generated text that other checks consume. That text is the module descriptor YAML the descriptor schema parses, the OpenAPI and authorization declarations, the docs page, and the locale dictionaries.

## Key elements
- `OPTIONS`: a baseline `ScaffoldOptions` fixture (`name: 'field-notes'`, `tier: 'core'`, summary `"It's a note."`, `audit: true`, `regenerate: false`). The apostrophe in the summary exercises YAML quoting.
- `contentOf(options, file)`: returns the content of one planned file. It matches either a repo path or a path relative to `src/modules/<name>/`, and throws if the file isn't in the plan.
- `labels(locale, labelled)`: parses the planned `locales/<locale>.json`. `labelled` is passed to `planModule` as a `Set` of fields some dictionary already labels.
- `describe('planModule')`:
  - Asserts the exact ordered list of 33 planned paths. These cover the module, services, domain, routes, controllers, locales, openapi, authorization, rules, audit, tests and a docs page for the module.
  - Locale labelling: only fields not yet labelled get `validation.attributes` entries, in both `en` and `it`.
  - The manifest registers the locales folder.
  - All writes stay inside `src/modules/field-notes/` or the module's single docs page under `docs/modules/`.
  - With `audit: false`, `audit.ts`, `rules.yaml` and the pre-rendered generated rules file are dropped, and `crud.ts` has no `recordAudit` or `AuditActions`. It still takes `context: CallerContext`.
- `describe('the audit rules')`: the four actions in `rules.yaml` must all appear in the pre-rendered generated rules file planned alongside it.
- `describe('the generated module.yaml')`: it parses with `moduleDescriptorSchema`, with and without audit. It checks the summary, `tags` (`['tier:core']`) and `dependsOn` (`[]`).
- `describe('the generated declarations')`:
  - `authorization.yaml` has one rule per action (read, create, update, delete) on `FieldNote`, bundled in a `FieldNoteManagement` set.
  - `openapi.yaml` has six operation ids, including the Replace/Update request schema pair.
  - `FieldNote.required` includes `actions`, and `FieldNoteActions.required` is `['update', 'delete']`.
  - The docs page starts with the required front-matter. Its markers appear in order: lead, module-graph start, permissions start, `## Read next`. The module-graph start and end markers are both present.
- `describe('collidingSchemas')`: for a module named `users`, it returns the names (`User`, `UserActions`) that are already declared elsewhere, and `[]` when nothing collides.

## Relationships
- `scripts/scaffold/plan.ts`: the code under test. It provides `planModule(options, labelledFields?)`, which returns `{ files, names }`, and `collidingSchemas(names, existing)`.
- `scripts/scaffold/options.ts`: supplies the `ScaffoldOptions` type used to build the fixtures.
- `scripts/docs/module-descriptor.ts`: supplies `moduleDescriptorSchema`. The tests parse the generated module descriptor YAML with it to confirm the scaffold output satisfies the real strict schema.
- It also uses the `yaml` package to parse generated YAML.

## Notes
- The header comment marks the `docs/…` strings as checker inputs, not citations, so the docs citation checker should ignore them.
- Tests use the globals `describe`, `it` and `expect`, which are not imported.
- `toSorted` and `replaceAll` are used, so the runtime needs a recent Node.
- The path-list test is order-sensitive. Adding or reordering planned files means updating it.
