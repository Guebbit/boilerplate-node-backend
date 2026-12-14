---
source: scripts/scaffold/templates-code.ts
source_sha256: be05b9d444ce18640a8d69844c1f853b9639c41a121acab7610a5adb54edb29e
context_sha256: 34c522f7b0d9570b5b1608bd9de0ceebe616dd8e408b223927cac4523bc1bbe4
generated_at: 2026-12-14T07:25:01.207750+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/templates-code.ts

## Purpose
Holds the runtime-file templates for a scaffolded module, written as plain template literals. The generated module is a small admin collection (a `name` and optional `notes`) modelled on the `notes` module's core, with keyed list / create / replace / patch / delete behind one gate. Each generated file opens with a header giving its role in any module and then what it does here. Prettier reformats the output, so templates favour readability over final layout.

## Key elements
Each export takes the names/options and returns a string, except `auditEntries`, which returns data.
- `moduleYaml(options)`: the module's YAML descriptor body (summary, `subdomain: generic`, `tier:` tag, empty `dependsOn`). Single quotes in the summary are escaped.
- `moduleManifest(names)`: the manifest the registry imports. It is an `AppModule` with one admin router mounted at `names.basePath`, `personalData: 'none'`, and a `locales` directory.
- `localeFile(locale, labelled)`: JSON dictionary (`en` or `it`) with field labels for `name` and `notes` under a `validation.attributes` key. Fields already in `labelled` are skipped. Labels come from the `FIELD_LABELS` table.
- `barrel(names)`: the public barrel. It re-exports services and domain, plus model types only (`export type *`).
- `auditEntries(names)`: returns four `{ value, description }` entries (`admin.<entitySnake>.viewed|created|updated|deleted`).
- `rulesYaml(names)`: the `rules.yaml` audit names, built from `auditEntries`.
- `rulesSchemaFile(names)`: the zod `rulesSchema` and the `rulesGenerate` spec that generates a file exporting `<pluralCamel>AuditActions`. It uses `String.raw`.
- `auditFile(names)`: re-exports the generated audit actions and augments `AuditActionMap` in `@infrastructure/observability/audit`.
- `authorizationYaml(names)`: one tenant-scoped rule per entry in `RULE_ACTIONS`, plus one permission set named by `permissionSetName`. The private `describeAction` supplies the description verbs.
- `authorizationRolesYaml(names)`: grants that set to `admin`.
- `modelFile(names)`: the Mongoose schema and model with timestamps and a `createdAt: -1` index. It also emits `<Entity>Row` (the wire type without `actions`), the document and model types, and the serialization transform from `applySerialization`.
- `repositoryFile(names)`: the repository built on `createRepository`, using the model transform and a search over name and notes. The visible content is cut off partway through this template. Further templates may follow.

## Relationships
- `names.ts`: supplies the `ModuleNames` type (`kebab`, `words`, `entity`, `entityCamel`, `entitySnake`, `pluralCamel`, `basePath`), `RULE_ACTIONS` and `permissionSetName`. These drive all naming and the authorization rules.
- `options.ts`: supplies `ScaffoldOptions` (`summary`, `tier`), used by `moduleYaml`.
- `plan.ts`: not imported here. As a graph neighbour it presumably calls these template functions to build the file plan, but this is not visible in the content shown.
- `tests/cross-cutting/guarded-steps-stay-unpublished.test.ts` and `tests/unit/infrastructure/http/validation-messages.test.ts`: not referenced in the visible content, and no direct interaction is shown.

## Notes
- Generated comments avoid backticks because they would need escaping inside the template literals.
- Label ownership is single-claim: `localeFile` omits any field a dictionary already labels, so only one module defines each label.
- The generated rules file is written by `npm run regenerate` from `rules.yaml`, not read at boot. The strings type the app-wide `AuditActionMap` union.
- The `moduleManifest` comment marks `personalData: 'none'` as a reviewed answer for collections with no user-linked field, to be changed once a record names a person.
- `rulesSchemaFile` uses `String.raw` because its regex contains backslashes. The other templates use ordinary template literals.
