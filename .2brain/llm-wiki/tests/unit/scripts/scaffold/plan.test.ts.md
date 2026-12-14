---
source: tests/unit/scripts/scaffold/plan.test.ts
generated_at: 2026-12-14T09:31:59.515280+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/scaffold/plan.test.ts

## Purpose
Unit tests for `planModule` and `collidingSchemas` from the scaffold planner. They pin down what a module scaffold writes: the file list, the `--no-audit` switch, and the generated text that other checks consume (the module descriptor YAML that the descriptor schema parses, the OpenAPI and authorization fragments, the docs page, locale dictionaries). The `docs/…` strings in the file are checker inputs, not citations (see the top-of-file comment).

## Key elements
- `OPTIONS`: a fixture `ScaffoldOptions` (`name: 'field-notes'`, `tier: 'core'`, a summary containing an apostrophe, `audit: true`, `regenerate: false`).
- `contentOf(options, file)`: returns the planned content for a path. It matches either the exact path or `src/modules/<name>/<file>`, and throws if the file isn't in the plan.
- `labels(locale, labelled)`: calls `planModule(OPTIONS, new Set(labelled))` and returns the parsed `locales/<locale>.json` for that locale.
- `describe('planModule')`:
  - the exact ordered list of 33 planned paths (module folder, tests, and a docs page under `docs/modules/`);
  - only the missing field labels are written, in `en` and `it`;
  - the module manifest (`module.ts`) registers the `locales` folder;
  - every path falls inside the module folder or the docs page;
  - `audit: false` drops `audit.ts`, the rules YAML, the pre-rendered generated rules file and all `recordAudit`/`AuditActions` usage, but the CRUD service file still takes `context: CallerContext`.
- `describe('the audit rules')`: the rules YAML lists 4 audit actions, and each appears in the pre-rendered generated rules file.
- `describe('the generated module.yaml')`: the generated descriptor YAML parses against the strict `moduleDescriptorSchema` (with or without audit). The summary round-trips with its quote, `tags` is `['tier:core']` and `dependsOn` is `[]`.
- `describe('the generated declarations')`:
  - `authorization.yaml`: four rules (`read`, `create`, `update`, `delete` on `FieldNote`) plus one `FieldNoteManagement` set containing them.
  - `openapi.yaml`: six operation IDs; `Replace…Request` and `Update…Request` schemas; `FieldNote` requires `actions`; `FieldNoteActions` requires `update` and `delete`.
  - the docs page: starts with front-matter (`type: concept`, `audience: [developer]`); its sections appear in the order lead, module-graph markers, permissions marker, `## Read next`; it keeps the `module-graph:field-notes` start and end markers.
- `describe('collidingSchemas')`: for the `users` module, returns the names (`User`, `UserActions`) that already exist in the given set, and `[]` for an empty set.

## Relationships
- `scripts/scaffold/plan.ts`: the code under test (`planModule`, `collidingSchemas`).
- `scripts/scaffold/options.ts`: supplies the `ScaffoldOptions` type for the fixtures.
- `scripts/docs/module-descriptor.ts`: supplies `moduleDescriptorSchema`, used to check that the generated descriptor YAML is valid.
- Uses the `yaml` package to parse generated YAML.

## Notes
- The tests assert on generated text with `toContain`, regexes and parsed YAML/JSON rather than snapshots.
- The file-list test is order-sensitive, so adding, removing or reordering planned files requires updating it.
- `planModule`'s optional second argument is the set of fields that dictionaries already label. It controls which attributes the locale files add.
