---
source: src/modules/notes/factories.ts
source_sha256: ad06a4383a23f2f45f4f3ddbca3ec6d3b08d461c4d23018bf248083f4cc6b7e0
context_sha256: 5d30c96c0b070917e6068af61242209a075d07e7cb3141d0009dc3095048385e
generated_at: 2026-12-14T08:13:50.433645+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/factories.ts

## Purpose
Test and seed fixture builder for the notes module. It produces a single draft note with every field defaulted, so callers only specify what matters to their case. It is reachable at `@modules/notes/factories` and deliberately kept out of the module barrel, because it writes rows directly and bypasses the rules a service enforces.

## Key elements
- `NoteOverrides` — input interface. `userId` (24-char hex string) is required. Optional: `title`, `body`, `status`, `id` (pins `_id`), `publishedAt`.
- `PinnedNote` — type `Partial<NoteDocument> & { _id: Types.ObjectId }`. It describes a fixture with a pinned `_id`, which a seed needs to find the same row again.
- `makeNote(overrides)` — returns a `Partial<NoteDocument>` ready for `noteRepository.create`. Defaults:
  - `title`: `'A note'`
  - `body`: `'What this note says.'`
  - `status`: `NoteStatus.draft`
  - `_id` is included only when `id` is given.
  - `publishedAt` is included only when it is given.
  - `userId` (and `id`, if present) are converted to `Types.ObjectId`.

## Relationships
- Imports the `NoteDocument` type from `./model`, which defines the shape of the returned object.
- Imports `NoteStatus` from `@types` (`src/types/index.ts`) for the default status.
- `scenarios/notes.ts` and `src/modules/notes/tests/factories.ts` are its graph neighbors, consistent with the seed and test uses described in the module doc. The file content does not show how they call it.

## Notes
- `makeNote` returns a plain object and does not persist anything. The caller passes it to the repository.
- Nothing is validated here. An invalid hex string for `userId` or `id` would make `new Types.ObjectId(...)` throw.
- Passing `publishedAt` does not change `status`. The two are independent, so set both for a published note.
- Because factories skip service rules, import them only from tests and seeds, never from application code.
