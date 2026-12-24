---
source: scenarios/notes.ts
source_sha256: 96d5643487201ab475db55a18f49d57d2128ccc81cc077b0612bdef831638aa8
context_sha256: 2a2a68885ed953d511425f7bd508472a2b18e11de36f456defe3394597bffcc8
generated_at: 2026-12-24T04:14:34.744192+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/notes.ts

## Purpose
Defines the `notes` module's slice of the demo dataset: four pinned notes covering each status (published, draft, archived) plus a "welcome" note, so the module's screens open with data. The file is module-owned, so deleting the module deletes this file and its fixture entry with it.

## Key elements
- `SEED_NOTE_IDS` (private): fixed ObjectId strings for the published, draft, archived and welcome notes, so journeys and screenshots can reference specific rows.
- `noteFixtures` (private): `PinnedNote[]` built with `makeNote(...)`, each given its pinned `_id`. All are owned by `ADMIN_KEY_USER_ID`. The published and welcome notes use `NoteStatus.published`, and the archived note uses `NoteStatus.archived`. The draft note sets no status or `publishedAt`, so it takes `makeNote`'s defaults.
- `SEED_CREATED_AT` (private): one shared `createdAt` date applied to every note.
- `seedNoteCollection` (private): runs `insertIfAbsent(noteRepository, { ...fixture, createdAt: SEED_CREATED_AT })` for every fixture via `Promise.all`. It returns `SeedOutcome[]`.
- `moduleFixture` (exported): `{ seed: seedNoteCollection }`, this module's entry in the `shop` fixture table.

## Relationships
- `@scenarios/seed` (`scenarios/seed.ts`): supplies `insertIfAbsent` and the `SeedOutcome` type.
- `@modules/admin-key/resolver` (`src/modules/admin-key/resolver.ts`): supplies `ADMIN_KEY_USER_ID`, the owner of all seeded notes.
- `@modules/notes/factories` (`src/modules/notes/factories.ts`): supplies `makeNote` and the `PinnedNote` type.
- `@modules/notes/repository` (`src/modules/notes/repository.ts`): `noteRepository` is the target the fixtures are inserted into.
- `@types` (`src/types/index.ts`): supplies the `NoteStatus` enum.
- Consumers: per the comments, `moduleFixture` is collected into `moduleFixtures` (`./module-fixtures`) and run by the furnished seed, which is also behind `shop`. The comments also say `npm run regenerate` picks the entry up, so deleting this file deletes the entry.

## Notes
- All notes share one `createdAt` because the seed inserts in parallel. Clock-stamped rows would differ by milliseconds, and the list (newest first, then `_id`) would come back in a different order on each run.
- `insertIfAbsent` is used for inserts, so the name suggests re-seeding skips rows that already exist. The file doesn't show its exact semantics.
- The published "Training a puppy to sit" note is meant to be readable through the public door, per the comments.
- The "Welcome" note is meant to be copied as a template, then deleted.
- The file header links further background on how a scenario is built, in `docs/understand/idempotency.md`'s sibling docs; the link itself is not reproduced here.
