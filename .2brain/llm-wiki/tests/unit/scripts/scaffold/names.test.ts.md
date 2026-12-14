---
source: tests/unit/scripts/scaffold/names.test.ts
source_sha256: b6213122616187bc8c97799dd130d6041141ced900d63ad9c42529457860dc8e
context_sha256: 9f1391f4ca5f8edb6c78d7e53befcf9a6dca37c7bd5a4e2187a2fafc32de7368
generated_at: 2026-12-14T09:31:38.734657+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/scaffold/names.test.ts

## Purpose
Unit tests for the name-derivation and name-validation helpers in `scripts/scaffold/names.ts`. Every scaffold template reads these derived spellings, so a wrong casing here would produce a wrong identifier in every generated file. The tests pin down which module and entity names are accepted or refused, and exactly what each derived spelling looks like.

## Key elements
- **`isValidModuleName` tests**
  - Accepts lowercase kebab-case: `notes`, `field-notes`, `api-keys`.
  - Refuses uppercase, underscores, digits, leading or trailing hyphens, double hyphens, and the empty string.
  - Digits are refused because the permission-key grammar allows only letters and dots.
- **`isValidEntityName` tests**
  - Requires PascalCase, letters only. `FieldNote` passes. `fieldNote` and `Field-Note` fail.
- **`deriveNames` tests**
  - For `field-notes`, the result has these fields: `kebab`, `identifier`, `entity`, `entityCamel`, `entitySnake`, `entityKebab`, `pluralKebab`, `plural`, `pluralCamel`, `basePath` (`/field-notes`) and `words` (`field notes`).
  - Singularisation is naive: `categories` becomes `Category`, `glass` becomes `Glass`, and `boxes` becomes `Boxe`.
  - An optional second argument overrides the entity, so `deriveNames('boxes', 'Box').entity` is `Box`.
  - A singular input such as `catalog` still yields distinct names: entity `Catalog` and plural `Catalogs`.
- **`permissionSetName` tests**
  - The permission set that bundles the permissions is named after the entity. For `field-notes` it is `FieldNoteManagement`.

## Relationships
Imports `deriveNames`, `isValidEntityName`, `isValidModuleName` and `permissionSetName` from `scripts/scaffold/names.ts` and tests them directly. It has no other dependencies.

## Notes
- The `boxes` to `Boxe` case documents a known limitation of the naive singular. The `--entity` override is the intended fix.
- The `catalog` test guards against the record type and its collection type sharing one name.
