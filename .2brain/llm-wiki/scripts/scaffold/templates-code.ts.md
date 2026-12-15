---
source: scripts/scaffold/templates-code.ts
source_sha256: be05b9d444ce18640a8d69844c1f853b9639c41a121acab7610a5adb54edb29e
context_sha256: 42607f272025214aabc42027eacd18d4fe0f1f8da790a8ec69f1615ce525f874
generated_at: 2026-12-14T10:14:33.209362+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/templates-code.ts

## Purpose
Holds the runtime files of a scaffolded module as plain template literals. The generated module is a small admin-only keyed collection (a name plus optional notes, with list / create / replace / patch / delete behind one gate), modelled on the `notes` module's core. Each generated file opens with a header giving its role in any module, then what it does here. Prettier reformats the output, so templates favor readability over final layout.

## Key elements
- `moduleYaml(options)`: builds `module.yaml` (summary with single quotes escaped, `subdomain: generic`, a `tier:` tag, empty `dependsOn`).
- `moduleManifest(names)`: the manifest the registry imports. It is an `AppModule` with `name`, one mount at `names.basePath` using `./routes`, `personalData: 'none'`, and a `locales` path.
- `localeFile(locale, labelled)`: JSON `validation.attributes` dictionary for `en` or `it`. Fields in `labelled` are skipped, because a label is claimed by only one module. Labels come from the internal `FIELD_LABELS` (`name`, `notes`).
- `barrel(names)`: the public barrel, exporting `./services`, `./domain` and the `./model` types.
- `auditEntries(names)`: the four audit actions (`admin.<entitySnake>.viewed/created/updated/deleted`) with descriptions.
- `rulesYaml(names)`: the `rules.yaml` audit names, built from `auditEntries`.
- `rulesSchemaFile(names)`: a `String.raw` template for the zod `rulesSchema` and the `rulesGenerate` spec, which names the generated output file in the module's directory.
- `auditFile(names)`: the audit vocabulary file. It re-exports `<pluralCamel>AuditActions` from the generated rules file and augments `AuditActionMap` in `@infrastructure/observability/audit`.
- `authorizationYaml(names)`: permission rules (one per `RULE_ACTIONS` entry, scope `tenant`) plus a single permission set named by `permissionSetName`.
- `authorizationRolesYaml(names)`: grants that set to `admin`.
- `describeAction` (internal): maps an action to its description's verb phrase.
- `modelFile(names)`: the Mongoose schema and model, with `<Entity>Row`, `<Entity>Document` and `<Entity>Model` types, a `createdAt: -1` index, and the serialization transform.
- `repositoryFile(names)`: the repository, built with `createRepository` from `@infrastructure/persistence/create-repository`, with a search over name and notes. The visible content ends partway through this template.

## Relationships
- `./names`: imports `RULE_ACTIONS`, `permissionSetName` and the `ModuleNames` type. Every template draws its identifiers (`kebab`, `entity`, `entityCamel`, `pluralCamel`, `entitySnake`, `words`, `basePath`) from it.
- `./options`: imports `ScaffoldOptions`, which only `moduleYaml` uses (`summary`, `tier`).
- `plan.ts` and `tests/cross-cutting/guarded-steps-stay-unpublished.test.ts` are graph neighbors. The visible content does not show how either interacts with this file.

## Notes
- Generated comments must avoid backticks, since they would need escaping inside these template literals.
- `rulesSchemaFile` uses `String.raw` because its content contains regex backslashes. The other templates use ordinary template literals.
- Headers link to docs with `@see docs/modules/${names.kebab}.md#...` anchors.
- `rulesYaml` says the file is not read at boot. `npm run regenerate` generates a file from it, because the strings type the app-wide `AuditActionMap` union.
- `describeAction` falls back to the raw action name for an unknown action.
