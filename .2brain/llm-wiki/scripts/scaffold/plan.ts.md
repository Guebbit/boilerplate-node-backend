---
source: scripts/scaffold/plan.ts
generated_at: 2026-12-14T10:13:44.977873+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/plan.ts

## Purpose
Describes, as pure data, every file the module scaffolder will create: a list of repo-relative paths with unformatted content. Keeping it free of disk access lets a unit test assert the plan directly, so the CLI only needs to do the refusal check, the writes and the process calls.

## Key elements
- `PlannedFile` — `{ path, content }`. The path is repo-relative with forward slashes. The content is unformatted, because the CLI runs Prettier over it before writing.
- `ScaffoldPlan` — `{ names, files }`: the module's `ModuleNames` plus every file to create.
- `planModule(options, labelled = new Set())` — the main export. It derives names with `deriveNames(options.name, options.entity)` and concatenates the files from the internal builders below. It does not make edits outside the module folder; the comment assigns those to `registerModule`.
- `collidingSchemas(names, taken)` — returns which of the module's would-be schema names already exist in `taken`. The names checked are the entity name, the entity name plus `Actions`, the entity name plus `Sort`, the plural name plus `Response`, and `Create`, `Replace` and `Update` followed by the entity name and `Request`. This lets a scaffold that would redeclare a schema (e.g. `User`) be refused before anything is written.
- Internal builders, all under `src/modules/<kebab>/` unless noted:
  - `runtimeFiles` — always emitted:
    - module.yaml, module.ts, index.ts, model, repository, presenter, routes, factories;
    - services (`index`, `crud`, `actions`) and domain (`index`, `rules`);
    - English and Italian locale JSON files under `locales/`;
    - five controllers: list, get-item, post, update, delete.
  - `declarationFiles` — the OpenAPI fragment, `authorization.yaml` and `authorization-roles.yaml`. When `options.audit` is set, it also adds the audit files.
  - `auditFiles` — a rules YAML file, a rules schema file, a generated rules TypeScript file and `audit.ts`.
  - `testAndDocumentFiles` — unit tests (routes, factories, domain), an integration service test, a contract API test, and `docs/modules/<kebab>.md`.

## Relationships
- `names.ts` — `deriveNames` and the `ModuleNames` type supply every path and identifier spelling.
- `options.ts` — supplies the `ScaffoldOptions` type. `tier` and `audit` are read here, and the options are also passed to some templates.
- `templates-code.ts` — provides the content for the runtime, audit and authorization files.
- `templates-contract.ts` — `openapiFragment(names, tier)` produces the OpenAPI fragment content.
- `templates-documentation-tests.ts` — provides the smoke tests and the docs page.
- `scripts/contracts/shared-rules-render.ts` — `renderGenerated` produces the generated rules file content, using the audit entries supplied by the `templates-code.ts` module.
- `apply.ts` — presumably consumes the plan to do the writes, but this is not visible in this file. `tests/unit/scripts/scaffold/plan.test.ts` and `apply.test.ts` are the corresponding tests.

## Notes
- The generated rules file is written at scaffold time so the module compiles before the first regenerate run.
- `labelled` marks request fields that some dictionary already labels. It only affects the content of the two locale files.
