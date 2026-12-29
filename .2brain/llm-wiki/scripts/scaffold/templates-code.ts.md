---
source: scripts/scaffold/templates-code.ts
source_sha256: 2fc3952ad68fdf1d9c5a60d587940d3ea1136d2e66f09b946f4218049c0d55e9
context_sha256: 34c522f7b0d9570b5b1608bd9de0ceebe616dd8e408b223927cac4523bc1bbe4
generated_at: 2026-12-29T05:09:02.832588+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/templates-code.ts

## Purpose
Holds the runtime source files of a scaffolded module as plain template literals. The output is modelled on the `notes` module's core, cut down to an admin collection. It has a name and optional notes, and list, create, replace, patch and delete sit behind one permission gate. Each generated file opens with a header giving its role in any module and then what it does here. Prettier reformats the output, so the templates favour readability over final layout.

## Key elements
- `moduleYaml(options)` renders `module.yaml`. It escapes single quotes in the summary, sets `subdomain: generic` and a `tier:` tag, and defaults `floor` to `platform` with a TODO. `dependsOn` is empty.
- `moduleManifest(names)` renders the manifest the registry imports. It has one admin router mounted at `names.basePath`, `personalData: 'none'`, and a `locales` path. It is declared `satisfies AppModule`.
- `localeFile(locale, labelled)` returns JSON for `en` or `it` with `validation.attributes` labels for `name` and `notes`. Fields already in the `labelled` set are skipped, because one module claims each label.
- `barrel(names)` renders the public barrel. It re-exports `./services` and `./domain`, plus the types from `./model`.
- `auditEntries(names)` returns the four audit actions (`viewed`, `created`, `updated`, `deleted`) as `admin.<entitySnake>.<verb>` values with descriptions.
- `rulesYaml(names)` renders the `rules.yaml` audit names from `auditEntries`.
- `rulesSchemaFile(names)` renders the module's rules schema file. It has a zod `rulesSchema` and a `rulesGenerate` spec that writes `rules.generated.ts`.
- `auditFile(names)` renders the audit vocabulary. It re-exports `<pluralCamel>AuditActions` and augments `AuditActionMap`.
- `authorizationYaml(names)` renders the permission rules, one per `RULE_ACTIONS` entry with tenant scope, and one permission set named by `permissionSetName`.
- `authorizationRolesYaml(names)` grants that set to `admin`.
- `modelFile(names)` renders the Mongoose schema and model. It includes the Row and Document types, a `createdAt: -1` index, and the serialization transform.
- `repositoryFile(names)` starts the repository template, built on the shared `createRepository` factory. The visible part cuts off before the rest.
- `FIELD_LABELS` and `describeAction` are private helpers.

## Relationships
- `names.ts` supplies the `ModuleNames` type (`kebab`, `entity`, `entityCamel`, `entitySnake`, `pluralCamel`, `words`, `basePath`), `RULE_ACTIONS` and `permissionSetName`. Every template reads these.
- `options.ts` supplies `ScaffoldOptions`. Only `moduleYaml` uses it, for `summary` and `tier`.
- `plan.ts` is the neighbour that most plausibly assembles these templates into the scaffold's file plan. Nothing in this file's visible content confirms that.
- The two tests, `guarded-steps-stay-unpublished.test.ts` and `validation-messages.test.ts`, are graph neighbours. The visible content shows no direct interaction with them. The locale and `validation.attributes` output is the part that relates to the validation-messages concern.

## Notes
- Generated comments avoid backticks because they would need escaping inside the template literals. `rulesSchemaFile` uses `String.raw`, so it keeps its backslashes and its regex literal as written.
- `moduleYaml` writes `floor: platform` with a TODO. The comment calls it the lowest floor, right for a module that uses no sibling yet.
- Each generated file's header links to `docs/...` anchors, including `docs/modules/<kebab>.md`.
- The `rulesYaml` and `auditFile` comments say these files are present unless the module opted out.
