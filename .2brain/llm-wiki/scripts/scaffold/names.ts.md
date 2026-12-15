---
source: scripts/scaffold/names.ts
generated_at: 2026-12-14T10:13:23.401507+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/names.ts

## Purpose
Derives every spelling of a new module's name (kebab, camel, Pascal, snake, plural, path, prose) once from the folder name, so scaffold templates never re-derive casing themselves. It also holds name validators and the shared permission-rule constants.

## Key elements
- `ModuleNames` — interface listing all derived spellings: `kebab`, `identifier`, `entity`, `entityCamel`, `entitySnake`, `plural`, `entityKebab`, `pluralKebab`, `pluralCamel`, `basePath`, `words`.
- `deriveNames(kebab, entityOverride?)` — builds a `ModuleNames` from a validated folder name. The entity is the override if given, otherwise the naive singular of the PascalCase folder name.
- `isValidModuleName(name)` — true for lower-case letters only, hyphen-separated (`/^[a-z]+(?:-[a-z]+)*$/`). Digits are refused on purpose.
- `isValidEntityName(entity)` — true for a PascalCase name made of letters only (`/^[A-Z][A-Za-z]*$/`).
- `RULE_ACTIONS` — `['read', 'create', 'update', 'delete']`, the actions a scaffolded module's permission rules cover, in declaration order.
- `permissionSetName(names)` — returns `<Entity>Management`, e.g. `FieldNoteManagement`.
- Private helpers: `pascal`, `lowerFirst`, `snake`, `hyphenate`, `singular`, `pluralOf`.

## Relationships
The neighbor files are the likely consumers (the file itself imports nothing):
- `templates-code.ts`, `templates-contract.ts` and `templates-documentation-tests.ts` are the templates the `ModuleNames` spellings feed.
- `options.ts` and `plan.ts` belong to the scaffold flow around it. The `--entity` flag mentioned in a code comment is the source of `entityOverride`.
- `tests/unit/scripts/scaffold/names.test.ts` is the unit test for this file.
- `scripts/docs/module-registry.ts` is a graph neighbor, but this file shows no direct interaction with it.

## Notes
- `deriveNames` does not validate its input; callers are expected to pass a name that already passed `isValidModuleName`.
- The `identifier` field is documented as the default-import identifier in `src/modules.generated.ts`.
- The singular is naive: `-ies` becomes `-y`, a trailing `s` is dropped unless it is `ss`. For irregular nouns, use the entity override.
- `pluralOf` uses the folder's Pascal name as the plural when it differs from the entity. When the two are equal, it appends `s` (`Catalog` to `Catalogs`), so the type names never collide.
- `entitySnake`, `entityKebab` and `pluralKebab` are derived from PascalCase by inserting separators before capitals. Names with consecutive capitals would split at each capital (for example, `HTTPLog` gives `h_t_t_p_log`).
