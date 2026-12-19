---
source: scripts/scaffold/names.ts
source_sha256: 7e8f054e7f3547a797ac563d095bf3aace28048fef89b81d5804f5560ab4d1e8
context_sha256: f071907648be2f547e2ae99b19652f0a0e247f390ad54312ae25cab3fbda65d3
generated_at: 2026-12-19T06:07:07.010939+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/names.ts

## Purpose
Derives every spelling of a new module's name (kebab, camel, Pascal, snake, plural, path, prose) once from the folder name, so scaffold templates never re-derive casing themselves. It also validates folder and entity names and names the module's permission set.

## Key elements
- `ModuleNames` — interface holding all derived spellings: `kebab`, `identifier`, `entity`, `entityCamel`, `entitySnake`, `plural`, `entityKebab`, `pluralKebab`, `pluralCamel`, `basePath` (`/field-notes`), `words` (`field notes`).
- `isValidModuleName(name)` — true for lower-case letters only, hyphen-separated (`/^[a-z]+(?:-[a-z]+)*$/`). Digits are refused deliberately.
- `isValidEntityName(entity)` — true for PascalCase letters only (`/^[A-Z][A-Za-z]*$/`).
- `deriveNames(kebab, entityOverride?)` — builds a `ModuleNames`. The entity is the override if given, otherwise the naive singular of the PascalCase folder name. The plural stem comes from `pluralOf`.
- `RULE_ACTIONS` — `['read', 'create', 'update', 'delete']`, the actions a scaffolded module's permission rules cover.
- `permissionSetName(names)` — returns `<Entity>Management`, e.g. `FieldNoteManagement`.
- Private helpers: `pascal`, `lowerFirst`, `snake`, `hyphenate`, `singular`, `pluralOf`.

## Relationships
The neighbors listed include the scaffold templates (`templates-code.ts`, `templates-contract.ts`, `templates-documentation-tests.ts`), `plan.ts`, `options.ts`, `scripts/docs/module-registry.ts`, and `tests/unit/scripts/scaffold/names.test.ts`. The file itself imports nothing, so these are all consumers or tests, not dependencies. Based on the file's own docs, the templates read `ModuleNames`. The unit test file is the one that covers this module.

## Notes
- `singular` is naive: `-ies` becomes `-y`, a trailing `s` is dropped unless the word ends in `ss`. It is wrong for irregular nouns, which is what the `--entity` override is for.
- `pluralOf` uses the folder's PascalCase as the plural when it differs from the entity (`FieldNotes`). If they are identical (e.g. `Catalog`), it appends `s` so the singular and plural type names never collide.
- `snake` and `hyphenate` work from the PascalCase entity, so the audit-action noun (`field_note`) and handler file names (`field-note`, `field-notes`) follow the entity or plural, not the folder.
- `deriveNames` expects an already-validated folder name. It does no validation itself.
