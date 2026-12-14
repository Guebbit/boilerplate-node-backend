---
source: scripts/scaffold/names.ts
source_sha256: 7e8f054e7f3547a797ac563d095bf3aace28048fef89b81d5804f5560ab4d1e8
context_sha256: f071907648be2f547e2ae99b19652f0a0e247f390ad54312ae25cab3fbda65d3
generated_at: 2026-12-14T07:23:51.318431+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/names.ts

## Purpose
Derives every spelling of a new module's name (kebab, camel, Pascal, snake, plural, path, prose) once from the folder name, so scaffold templates never re-derive their own casing. It also holds name validators and a few scaffold-wide constants.

## Key elements
- `ModuleNames` — interface listing all derived spellings: `kebab`, `identifier`, `entity`, `entityCamel`, `entitySnake`, `plural`, `entityKebab`, `pluralKebab`, `pluralCamel`, `basePath`, `words`.
- `deriveNames(kebab, entityOverride?)` — builds a `ModuleNames` from a validated folder name. The entity is `entityOverride`, or else the naive singular of the PascalCase folder name.
- `isValidModuleName(name)` — true for lower-case letters only, hyphen-separated (`/^[a-z]+(?:-[a-z]+)*$/`). Digits are refused on purpose.
- `isValidEntityName(entity)` — true for PascalCase, letters only (`/^[A-Z][A-Za-z]*$/`).
- `RULE_ACTIONS` — `['read', 'create', 'update', 'delete']`, the actions a scaffolded module's permission rules cover.
- `permissionSetName(names)` — returns `<Entity>Management`, e.g. `FieldNoteManagement`.

Internal helpers (not exported): `pascal`, `lowerFirst`, `snake`, `hyphenate`, `singular`, `pluralOf`.

## Relationships
The neighbor files are not shown, so only the following is known from this file. Its exports (`deriveNames`, `ModuleNames`, the validators, `RULE_ACTIONS`, `permissionSetName`) are the shared naming source that the scaffold modules (`options.ts`, `plan.ts`, and the `templates-*.ts` files) would draw on. `tests/unit/scripts/scaffold/names.test.ts` is the corresponding unit test. This file imports nothing.

## Notes
- Singularization is naive: `-ies` becomes `-y`, a trailing `s` is dropped unless the word ends in `ss`. Irregular nouns need an explicit entity override (the `--entity` option, per the code comments).
- `pluralOf` uses the folder's PascalCase as the plural stem when it differs from the entity. When they are equal (e.g. `catalog`), it appends `s` so the entity and plural type names never collide.
- `entityKebab` and `pluralKebab` are derived from the entity and plural names via snake case. They are not derived from the folder name, so an entity override changes them.
- `deriveNames` does not validate its input. Callers are expected to pass a name that has already passed `isValidModuleName`.
