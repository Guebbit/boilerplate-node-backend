---
source: scenarios/notes.ts
source_sha256: 6ece39802d5f5772ece9985d7d4d8f0b3f234034ce5ee5950802370e77e0d859
context_sha256: 2f066a9b9c8db4039456fed08a7d29f821c6fedad7152d348d4588bbbd76416f
generated_at: 2026-12-14T09:51:38.235455+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/notes.ts

## Purpose
Provides the `notes` module's slice of the demo dataset: a handful of notes in each status so the module's screens open with data. It is self-contained, so deleting the module means deleting this file too.

## Key elements
- `SEED_NOTE_IDS` (private): pinned ObjectId strings for the four seeded notes, so journeys and screenshots can reference a specific row.
- `noteFixtures` (private): four `PinnedNote` entries built with `makeNote(...)` and given fixed `_id`s.
  - The editor (`SEED_EDITOR_ID`) owns one note per status: published, draft, archived.
  - The admin (`SEED_ADMIN_ID`) owns one published note ("Welcome to the notes module"), so the public door has something to read.
- `seedNoteCollection` (private): inserts every fixture via `insertIfAbsent(noteRepository, fixture)` in parallel and returns `Promise<SeedOutcome[]>`.
- `moduleFixture` (exported): `{ seed: seedNoteCollection }`, this module's entry in the `shop` fixture table.

## Relationships
- `scenarios/accounts.ts`: supplies `SEED_ADMIN_ID` and `SEED_EDITOR_ID`, used as note owners (`userId`).
- `scenarios/seed.ts`: supplies `insertIfAbsent` and the `SeedOutcome` type.
- `src/modules/notes/factories.ts`: supplies `makeNote` and the `PinnedNote` type.
- `src/modules/notes/repository.ts`: `noteRepository` is the target passed to `insertIfAbsent`.
- `src/types/index.ts`: supplies the `NoteStatus` enum (`published`, `archived`; the draft note omits `status` and relies on the `makeNote` default).
- Consumers: per the comments, `moduleFixture` is collected into `moduleFixtures` (`./module-fixtures`) and run by the furnished seed (also behind `shop`).

## Notes
- The entry is registered by `npm run regenerate`, which regenerates the fixture table in `scenarios/module-fixtures.ts`. Nothing is wired up by hand, and removing this file removes the entry on the next regeneration.
- Only the published and archived notes set `publishedAt`. The draft does not.
- Fixed IDs plus `insertIfAbsent` make seeding idempotent: rows already present are not duplicated.
