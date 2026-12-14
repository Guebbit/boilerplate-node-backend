---
source: src/modules/notes/tests/spec-world.ts
source_sha256: dd387df9897f9b9892cb163427ded7c56c42791251a517c2d783a5f217346994
context_sha256: 14e144c2d6b6519964df5888f927f16588f2dcc890c38568bb8f1493560f6ced
generated_at: 2026-12-14T08:18:46.344891+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/spec-world.ts

## Purpose
Declares what the `notes` module contributes to the shared "world" used by the test sweeps: a stored note that gets created for request paths that refer to one. The module's own header points to `docs/understand/modules-template.md`, which covers cleaning up by hand when a module is removed.

## Key elements
- `specWorld` (exported const, typed `SpecWorldContribution`): the module's single contribution. Its fields are:
  - `key: 'noteId'`: the name under which the seeded value is registered.
  - `seed(owner)`: calls `createNote({ userId: owner.id })` and resolves to `String(row._id)`. The note belongs to the account the sweep runs as.
  - `pathPrefixes: [/^\/notes\//]`: paths matching this regex are the ones that use the note.
  - `personalData: 'notes'`: a personal-data label for the notes data. The file doesn't show how this value is consumed.

## Relationships
- `tests/support/spec-world.ts`: the file the `SpecWorldContribution` type is imported from (via the `@tests/spec-world` alias). This file conforms to that contract.
- `src/modules/notes/tests/factories.ts`: provides `createNote`, which `seed` uses to create the note.

## Notes
- The seeded value is a string id, not the raw document.
- `seed` returns a promise, since `createNote(...)` is chained with `.then`.
