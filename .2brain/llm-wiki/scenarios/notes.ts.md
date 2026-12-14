---
source: scenarios/notes.ts
source_sha256: c81338d3f7e8d340422524d1d7c3638e397294950b35381fc0b0e9fc945a265e
context_sha256: 2a2a68885ed953d511425f7bd508472a2b18e11de36f456defe3394597bffcc8
generated_at: 2026-12-14T07:03:15.427464+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/notes.ts

## Purpose
Supplies the `notes` module's slice of the demo dataset: a handful of notes in each status (published, draft, archived) so the module's screens open on content. The file is self-contained to the module, so deleting the module deletes this file and its seed entry with it.

## Key elements
- `SEED_NOTE_IDS` — pinned ObjectId strings (`published`, `draft`, `archived`, `welcome`) so journeys or screenshots can reference a specific row instead of searching for it.
- `noteFixtures` — four `PinnedNote[]` entries built with `makeNote(...)`, each given a fixed `_id` from `SEED_NOTE_IDS`. All are owned by `ADMIN_KEY_USER_ID`.
  - Published: "Training a puppy to sit" (the one the public door can read) and "Welcome to the notes module" (a copyable example note).
  - Draft: "Notes on a first vet visit" (no status or `publishedAt` passed to `makeNote`).
  - Archived: "A winter coat checklist".
- `seedNoteCollection` — private; runs `insertIfAbsent(noteRepository, fixture)` for every fixture via `Promise.all` and returns `SeedOutcome[]`.
- `moduleFixture` — the only export, `{ seed: seedNoteCollection }`. It is this module's entry in the `shop` fixture table.

## Relationships
- `scenarios/seed.ts` (`@scenarios/seed`): provides `insertIfAbsent` and the `SeedOutcome` type.
- `src/modules/admin-key/resolver.ts` (`@modules/admin-key/resolver`): provides `ADMIN_KEY_USER_ID`, the owner of every seeded note.
- `src/modules/notes/factories.ts` (`@modules/notes/factories`): provides `makeNote` and the `PinnedNote` type.
- `src/modules/notes/repository.ts` (`@modules/notes/repository`): provides `noteRepository`, the target of the inserts.
- `src/types/index.ts` (`@types`): provides the `NoteStatus` enum (`published`, `archived`).
- The `moduleFixture` export is collected into `moduleFixtures` (`./module-fixtures`) and run by the furnished seed, which is also behind `shop`. According to the file's comments, `npm run regenerate` is what picks this file up.

## Notes
- Fixtures are pinned by `_id` and inserted with `insertIfAbsent`, so the seed is meant to be safely re-runnable.
- The `publishedAt` dates are hard-coded.
