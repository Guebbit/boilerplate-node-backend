---
source: src/modules/notes/tests/spec-world.ts
source_sha256: 3c0da91cbe9e9fca8afab3741e824171880862967ae0da49bcd515c5b7806e39
context_sha256: 14e144c2d6b6519964df5888f927f16588f2dcc890c38568bb8f1493560f6ced
generated_at: 2026-12-19T06:22:41.513215+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/spec-world.ts

## Purpose
Declares what the `notes` module contributes to the shared "spec world" used by the sweeps (cross-cutting test runs). It seeds a stored note and tells the sweeps which paths and literal values refer to it. `note` is the translatable entity kind that every checkout keeps, so translation paths resolve to a real row whichever shop modules are deployed.

## Key elements
- `specWorld` (exported `SpecWorldContribution`):
  - `key: 'noteId'`: the name under which the seeded note's id is exposed to the world.
  - `seed(owner)`: calls `createNote({ userId: owner.id })` and returns the new row's `_id` as a string. The note belongs to the account the sweep runs as.
  - `pathPrefixes`: `/^\/locales\/translations\//` and `/^\/notes\//`. These are the paths this contribution applies to.
  - `literals: { entityType: 'note' }`: fills the `entityType` value that translation paths use to name the entity kind.
  - `personalData: 'notes'`: a label for the personal-data category this seeded data belongs to. The file doesn't say how the sweeps use it.

## Relationships
- Imports the `SpecWorldContribution` type from `@tests/spec-world` (`tests/support/spec-world.ts`), which defines the contract this object implements.
- Imports `createNote` from `./factories` (`src/modules/notes/tests/factories.ts`) to create the stored note.

## Notes
- The module doc references the "what to clean up by hand" section of the module-removal documentation. It is relevant when removing a module, since this contribution is something to clean up by hand.
- Unlike shop-module contributions, this one doesn't depend on optional modules, because `note` is always present.
