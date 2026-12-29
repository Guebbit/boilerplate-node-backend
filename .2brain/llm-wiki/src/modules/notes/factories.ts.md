---
source: src/modules/notes/factories.ts
source_sha256: ad06a4383a23f2f45f4f3ddbca3ec6d3b08d461c4d23018bf248083f4cc6b7e0
context_sha256: b28e4174f06f2dd940c093ece3f627e0ef3f181dfd0bce60534d4fa003ac3a7d
generated_at: 2026-12-29T06:30:43.000732+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/factories.ts

## Purpose
Test and seed fixture builder for the notes module. It builds a single draft note with every field defaulted, so callers only specify what matters to their case. It is reachable at `@modules/notes/factories` and is deliberately not exported from the module barrel, because it writes rows without going through the rules a service enforces.

## Key elements
- `NoteOverrides`: the input interface.
  - `userId` (24-char hex) is required.
  - Optional fields: `title`, `body`, `status`, `id` (pins `_id`) and `publishedAt`.
- `PinnedNote`: a type, `Partial<NoteDocument>` with a required `_id: Types.ObjectId`. It describes a fixture whose `_id` is fixed, so a seed can find the same row again.
- `makeNote(overrides)`: returns a `Partial<NoteDocument>` ready for `noteRepository.create`.
  - `userId` is converted to a `Types.ObjectId`.
  - `title` defaults to `'A note'`.
  - `body` defaults to `'What this note says.'`.
  - `status` defaults to `NoteStatus.draft`.
  - `_id` is set only if `id` is given.
  - `publishedAt` is set only if it is given.

## Relationships
- `./model`: imports the `NoteDocument` type, used for the return type and for `PinnedNote`.
- `@types` (`src/types/index.ts`): imports the `NoteStatus` enum for the default status.
- `src/modules/notes/tests/factories.ts`: a graph neighbor. This file does not import it.

## Notes
- `makeNote` returns a plain partial object and does not persist anything. The caller passes it to the repository.
- `makeNote` does not return `PinnedNote`. Its return type is `Partial<NoteDocument>`, even when `id` is supplied.
- Omitting `publishedAt` leaves the key out entirely instead of setting it to `undefined`. The same applies to `_id` when `id` is omitted.
- `makeNote` does not check that `id` or `userId` are valid hex. An invalid value makes the `Types.ObjectId` constructor throw.
