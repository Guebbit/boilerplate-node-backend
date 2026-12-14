---
source: scripts/scaffold/plan.ts
generated_at: 2026-12-14T07:24:14.641011+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/plan.ts

## Purpose
Describes, as pure data, which files scaffolding a new module will create: a list of repo-relative paths with their unformatted content. Because it never touches a disk, a unit test can assert the plan directly. The CLI is left with only the refusal check, the file writes and the process calls.

## Key elements
- `PlannedFile` — `{ path, content }`. The path is repo-relative with forward slashes. The content is unformatted, and the CLI runs Prettier over it before writing.
- `ScaffoldPlan` — `{ names, files }`, the full plan for one module.
- `planModule(options, labelled = new Set())` — the entry point. It calls `deriveNames(options.name, options.entity)`, then concatenates the file groups below. It plans only files inside the module folder; edits outside it belong to `registerModule`.
- `collidingSchemas(names, taken)` — returns which of the module's schema names already exist in `taken` (the schema names declared in existing contract fragments). The names checked are built from `names.entity` and `names.plural`: the entity itself, plus its `Actions` and `Sort` variants, the plural with a `Response` suffix, and `Create`/`Replace`/`Update` + entity + `Request`. This lets the CLI refuse before anything is written.
- `runtimeFiles` (private) — the files every module gets under `src/modules/<kebab>/`:
  - the module manifest files, barrel, model, repository, presenter, routes and factories
  - `services/` (`index`, `crud`, `actions`)
  - `domain/` (`index`, `rules`)
  - English and Italian locale JSON files under `locales/`
  - five controllers: list, get-item, post, update and delete
- `declarationFiles` (private) — `openapi.yaml`, `authorization.yaml` and `authorization-roles.yaml`, plus `auditFiles` when `options.audit` is set.
- `auditFiles` (private) — `rules.yaml`, `rules.schema.ts`, a generated rules file and `audit.ts`. The generated file is rendered immediately so the module compiles before the first regenerate.
- `testAndDocumentFiles` (private) — unit tests (routes, factories, domain), an integration service test, a contract API test, and `docs/modules/<kebab>.md`.

## Relationships
- `./names` — `deriveNames` and the `ModuleNames` type supply every path and identifier spelling.
- `./options` — the `ScaffoldOptions` type. Its `tier`, `audit`, `name` and `entity` fields drive the plan.
- `./templates-code` — supplies the content for the runtime, audit and authorization files (imported as `code`).
- `./templates-contract` — `openapiFragment(names, tier)` supplies the OpenAPI content.
- `./templates-documentation-tests` — supplies the test files and the docs page (imported as `documentation`).
- `../contracts/shared-rules-render` — `renderGenerated` produces the content of the generated rules file.
- The tests `apply.test.ts` and `plan.test.ts`, and `scripts/scaffold/apply.ts`, are neighbors in the graph. This file shows none of their code. Its docs say the CLI does the writing and a unit test asserts the plan.

## Notes
- `labelled` defaults to an empty set. It is passed to `code.localeFile` to fill the English and Italian locale files.
- The generated rules file is rendered at plan time with a single `keyed-list` export named `<pluralCamel>AuditActions`, from the `audit` field of `rules.yaml`. It is not a template.
- File order in the plan is runtime files, then declarations (with audit when enabled), then tests and docs.
