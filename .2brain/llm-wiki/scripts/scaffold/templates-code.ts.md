---
source: scripts/scaffold/templates-code.ts
source_sha256: 2fc3952ad68fdf1d9c5a60d587940d3ea1136d2e66f09b946f4218049c0d55e9
context_sha256: 42607f272025214aabc42027eacd18d4fe0f1f8da790a8ec69f1615ce525f874
generated_at: 2026-12-29T05:55:38.689410+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/templates-code.ts

## Purpose
Holds the runtime source files of a newly scaffolded module as plain template literals and small generator functions. The generated module is modelled on the `notes` module's core, cut down to an admin collection. It has a name, optional notes, and keyed list, create, replace, patch and delete operations behind one permission gate. Each generated file opens with an `@module` header giving its role in any module, then what it does in this one. Prettier reformats the output, so the templates favour readability over final layout.

## Key elements
- `moduleYaml(options)`: builds the `module.yaml` body. It has the summary (single quotes escaped), `subdomain: generic`, a `tier:` tag, a placeholder `floor: platform` with a TODO, and an empty `dependsOn`.
- `moduleManifest(names)`: the manifest the registry imports. It is a default export `satisfies AppModule`, with one admin router mounted at `names.basePath`, `personalData: 'none'` and a `locales` directory.
- `localeFile(locale, labelled)`: returns the JSON dictionary for `en` or `it`. It holds `validation.attributes` labels for `name` and `notes` (from `FIELD_LABELS`), skipping any field already labelled by another module's dictionary.
- `barrel(names)`: the public `index` barrel. It exports `./services`, `./domain` and the types of `./model`.
- `auditEntries(names)`: returns the four audit actions (`viewed`, `created`, `updated`, `deleted`) as `{ value, description }`, with values like `admin.<entitySnake>.<verb>`.
- `rulesYaml(names)`: renders `rules.yaml` with the `audit:` list from `auditEntries`.
- `rulesSchemaFile(names)`: generates the module's rules schema (`rulesSchema` and `rulesGenerate`). It is a `String.raw` template, and its generate spec writes `rules.generated.ts` and exports `<pluralCamel>AuditActions`.
- `auditFile(names)`: re-exports the generated audit vocabulary. It augments `AuditActionMap` in `@infrastructure/observability/audit`.
- `authorizationYaml(names)`: renders one rule per entry in `RULE_ACTIONS` (subject `names.entity`, `scope: tenant`) and one permission set named by `permissionSetName(names)`.
- `authorizationRolesYaml(names)`: grants that set to `admin`.
- `modelFile(names)`: the Mongoose schema, document and model types, a `createdAt: -1` index, and the serialization transform via `applySerialization`. The schema has `name` (required) and `notes`.
- `repositoryFile(names)`: the repository, built on `createRepository` from `@infrastructure/persistence/create-repository`. The visible content cuts off partway through this template.
- `describeAction` (private): maps a rule action to its description phrase, falling back to the raw action.

## Relationships
- `names.ts`: supplies `ModuleNames`, which every template function takes, plus `RULE_ACTIONS` and `permissionSetName`. These drive the authorization output.
- `options.ts`: supplies `ScaffoldOptions`, used only by `moduleYaml` (`summary`, `tier`).
- `plan.ts`: not imported here. Its link is not visible in the shown content.
- `tests/cross-cutting/guarded-steps-stay-unpublished.test.ts`: not imported here. Its link is not visible in the shown content.

## Notes
- Generated comments must avoid backticks, because they would need escaping inside these template literals.
- `rulesSchemaFile` uses `String.raw`, so its regex backslashes pass through unescaped.
- `auditEntries` derives the singular word with `names.words.replace(/s$/, '')`.
- The generated headers contain `@see docs/...` links that point at the module's own docs page (`docs/modules/<kebab>.md`).
- `moduleYaml` writes the lowest floor (`platform`) with a TODO, which suits a module that uses no sibling yet.
