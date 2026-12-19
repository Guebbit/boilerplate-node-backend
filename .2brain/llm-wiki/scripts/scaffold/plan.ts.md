---
source: scripts/scaffold/plan.ts
source_sha256: f232427feeeaa633f0350f1ba077d7d2239416bbd28dbe2a6ed54c12bb456eff
context_sha256: adb47ae0a7f4bd3f0fa19d191dea7e1a350b7be858e857a010270ea3b0182a7c
generated_at: 2026-12-19T06:07:28.487066+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/plan.ts

## Purpose
Describes, as pure data, what scaffolding a new module writes: a list of files (repo-relative path plus unformatted content). Keeping it pure lets a unit test assert the plan without touching disk, so the CLI only has to do the refusal check, the writes and the process calls.

## Key elements
- `PlannedFile` — one file to create: `path` (repo-relative, forward slashes) and `content` (unformatted; the CLI runs Prettier before writing).
- `ScaffoldPlan` — the result of planning: the module's `names` (`ModuleNames`) and its `files`.
- `planModule(options, labelled = new Set())` — the main export. It derives names with `deriveNames(options.name, options.entity)` and concatenates the file groups below. It plans only files inside the module's folder. Edits outside the folder belong to `registerModule`.
- `collidingSchemas(names, taken)` — returns which of the module's schema names already appear in `taken`, the set of schema names declared in existing contract fragments. The checked names are `names.entity`, `${names.entity}Actions`, `${names.entity}Sort`, `${names.plural}Response`, and `Create/Replace/Update${names.entity}Request`. An empty result means the plan is safe.
- Internal file-group builders (not exported):
  - `runtimeFiles` — always planned under `src/modules/<kebab>/`: `module.yaml`, `module.ts`, `index.ts`, `model.ts`, `repository.ts`, `presenter.ts`, `services/{index,crud,actions}.ts`, `domain/{index,rules}.ts`, `routes.ts`, `factories.ts`, `locales/{en,it}.json`, and five controllers (get list, get item, post, update, delete).
  - `declarationFiles` — `openapi.yaml`, `authorization.yaml` and `authorization-roles.yaml`. When `options.audit` is set, it also adds the audit files.
  - `auditFiles` — `rules.yaml`, `rules.schema.ts`, a generated rules file and `audit.ts`. The generated file is rendered immediately with `renderGenerated`, so the module compiles before the first regenerate.
  - `testAndDocumentFiles` — unit tests (routes, factories, domain), an integration service test, a contract test, and `docs/modules/<kebab>.md`.

## Relationships
- `names.ts` supplies `deriveNames` and the `ModuleNames` type that every builder takes.
- `options.ts` supplies the `ScaffoldOptions` type. Its `audit` flag affects the plan, and the options are passed to several templates.
- `templates-code.ts` (imported as `code`) supplies the content for the runtime, authorization, rules and audit files.
- `templates-contract.ts` supplies `openapiFragment`, which receives the module's names and the tier option.
- `templates-documentation-tests.ts` supplies the test files and the docs page.
- `scripts/contracts/shared-rules-render.ts` supplies `renderGenerated`, which produces the generated rules file.
- `apply.ts` consumes the plan and does the writes. The tests `plan.test.ts` and `apply.test.ts` exercise the plan and its application. The source file itself doesn't show how `apply.ts` calls it.

## Notes
- `labelled` defaults to an empty set. It records request fields that an existing dictionary already labels and is passed only to the locale files.
- Audit files are generated only when `options.audit` is true.
- The plan content is unformatted. Formatting happens in the CLI, not here.
