---
source: tests/unit/scripts/scaffold/names.test.ts
source_sha256: b6213122616187bc8c97799dd130d6041141ced900d63ad9c42529457860dc8e
context_sha256: 9f1391f4ca5f8edb6c78d7e53befcf9a6dca37c7bd5a4e2187a2fafc32de7368
generated_at: 2026-12-14T14:16:58.248138+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/scaffold/names.test.ts

## Purpose
Unit tests for the name-derivation helpers in `scripts/scaffold/names.ts`. Every scaffold template reads these derived spellings, so a casing mistake here would produce a wrong identifier in every generated file. The tests pin down which module and entity names are accepted or refused and exactly what each derived spelling looks like.

## Key elements
- **`isValidModuleName` tests**: accept lowercase kebab-case (`notes`, `field-notes`, `api-keys`). Refuse uppercase, underscores, digits, leading or trailing hyphens, double hyphens, and the empty string. Digits are refused because the permission-key grammar allows only letters and dots.
- **`isValidEntityName` tests**: require PascalCase letters only. `FieldNote` passes; `fieldNote` and `Field-Note` fail.
- **`deriveNames` tests**:
  - `field-notes` yields the full set of spellings: `kebab`, `identifier`, `entity`, `entityCamel`, `entitySnake`, `entityKebab`, `pluralKebab`, `plural`, `pluralCamel`, `basePath` (`/field-notes`) and `words` (`field notes`).
  - Singularisation is naive: `categories` becomes `Category`, `glass` becomes `Glass`, and `boxes` becomes `Boxe`.
  - A second argument overrides the entity (`deriveNames('boxes', 'Box').entity === 'Box'`).
  - A singular input such as `catalog` still gives `entity` `Catalog` and `plural` `Catalogs`, so the record and its collection never share a type name.
- **`permissionSetName` test**: `permissionSetName(deriveNames('field-notes'))` returns `FieldNoteManagement`, named after the entity.

## Relationships
Imports `deriveNames`, `isValidEntityName`, `isValidModuleName` and `permissionSetName` from `scripts/scaffold/names.ts`, which is the only module under test.

## Notes
- The `boxes` to `Boxe` case documents a known limitation of the naive singulariser, which the entity override is meant to work around.
- The tests use `describe`/`it`/`expect` as globals with no import, so a global test runner configuration is assumed.
