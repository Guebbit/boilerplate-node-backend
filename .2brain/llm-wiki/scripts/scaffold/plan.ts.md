---
source: scripts/scaffold/plan.ts
source_sha256: f232427feeeaa633f0350f1ba077d7d2239416bbd28dbe2a6ed54c12bb456eff
context_sha256: adb47ae0a7f4bd3f0fa19d191dea7e1a350b7be858e857a010270ea3b0182a7c
generated_at: 2026-12-19T04:33:11.403482+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/plan.ts

## Purpose
Describes, as pure data, what scaffolding a new module writes: a list of files (repo-relative path plus unformatted content). Keeping it pure lets a unit test assert the plan without touching disk, so the CLI only handles the refusal check, the writes and the process calls.

## Key elements
- `PlannedFile` — one file to create: `path` (repo-relative, forward slashes) and `content` (unformatted; the CLI runs Prettier before writing).
- `ScaffoldPlan` — `{ names: ModuleNames, files: PlannedFile[] }`.
- `planModule(options, labelled = new Set())` — the main export. Derives names with `deriveNames(options.name, options.entity)` and returns the names plus the concatenation of the four file groups below. It plans only files inside the module folder; edits outside it belong to `registerModule`.
- `collidingSchemas(names, taken)` — returns which of the module's would-be schema names already exist in `taken` (the schema names declared in existing contract fragments). The names checked are built from `names.entity` and `names.plural`: the entity itself, `<entity>Actions`, `<entity>Sort`, `<plural>Response`, and `Create/Replace/Update<entity>Request`. An empty result means the plan is safe.
- `runtimeFiles` (internal) — the files every module gets: a module YAML file and `module.ts`, `index.ts`, `model.ts`, `repository.ts`, `presenter.ts`, `routes.ts`, `factories.ts`, the `services/` and `domain/` files, English and Italian locale JSON files under `locales/`, and five controllers (list, get-item, post, update, delete). `labelled` is passed to the locale files.
- `declarationFiles` (internal) — `openapi.yaml` (built with `options.tier`), `authorization.yaml` and `authorization-roles.yaml`. It adds the audit files only when `options.audit` is set.
- `auditFiles` (internal) — `rules.yaml`, `rules.schema.ts`, a generated rules file and `audit.ts`. The generated file is rendered now with `renderGenerated`, so the module compiles before the first regenerate. It exports `<pluralCamel>AuditActions` as a keyed list from the `audit` field.
- `testAndDocumentFiles` (internal) — unit tests (routes, factories, domain), an integration service test, a contract API test, and `docs/modules/<kebab>.md`.

## Relationships
- `names.ts` — supplies `deriveNames` and the `ModuleNames` type.
- `options.ts` — supplies the `ScaffoldOptions` type (`name`, `entity`, `tier`, `audit`, and so on).
- `templates-code.ts` — imported as `code`; it supplies the content for the runtime, authorization and audit source files.
- `templates-contract.ts` — supplies `openapiFragment`.
- `templates-documentation-tests.ts` — imported as `documentation`; it supplies the tests and the docs page.
- `scripts/contracts/shared-rules-render.ts` — supplies `renderGenerated`, used to produce the generated rules file.
- `apply.ts` and its test — consume the plan. `apply.ts` is the CLI side that runs the writes; from this file's content alone, its exact use of the plan isn't visible.
- `plan.test.ts` — unit-tests the plan.

## Notes
- Content is deliberately unformatted; formatting happens later, in the CLI.
- `labelled` defaults to an empty set. It tells the locale templates which request fields some dictionary already labels.
- `collidingSchemas` only computes the collisions. The refusal itself happens outside this file.
