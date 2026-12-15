---
source: src/modules/notes/tests/spec-world.ts
generated_at: 2026-12-14T12:06:27.971425+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/spec-world.ts

## Purpose
Declares what the `notes` module adds to the shared "spec world" used by the sweeps. It seeds a stored note, so translation paths that name an entity of kind `note` resolve to a real row. `note` is the translatable entity every checkout keeps, so this works whichever shop modules are deployed.

## Key elements
- `specWorld` (exported `SpecWorldContribution`):
  - `key: 'noteId'`: the world variable that holds the seeded note's id.
  - `seed(owner)`: calls `createNote({ userId: owner.id })` and returns the row's `_id` as a string. The note belongs to the account the sweep runs as.
  - `pathPrefixes`: `/^\/locales\/translations\//` and `/^\/notes\//`. These are the paths the contribution applies to.
  - `literals: { entityType: 'note' }`: fixed value for the entity-kind segment in translation paths.
  - `personalData: 'notes'`: a tag set to `'notes'`. The file does not show how the tag is used.

## Relationships
- Imports the `SpecWorldContribution` type from `@tests/spec-world` (`tests/support/spec-world.ts`), which defines the contract this object follows.
- Imports `createNote` from `./factories` (`src/modules/notes/tests/factories.ts`) to create the note row.

## Notes
- The seed returns the id as a string, not an ObjectId.
- The `/locales/translations/` prefix is claimed here, not only `/notes/`. This is because the translation paths take an entity kind, and `note` is always available.
- The module doc comment references `docs/build/module-removal.md#what-to-clean-up-by-hand`.
