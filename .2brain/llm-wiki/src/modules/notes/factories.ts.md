---
source: src/modules/notes/factories.ts
source_sha256: ad06a4383a23f2f45f4f3ddbca3ec6d3b08d461c4d23018bf248083f4cc6b7e0
context_sha256: b28e4174f06f2dd940c093ece3f627e0ef3f181dfd0bce60534d4fa003ac3a7d
generated_at: 2026-12-29T05:26:24.449054+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/factories.ts

## Purpose
Test and seed fixture builder for the notes module. It builds one draft note with every field defaulted, so callers only specify what matters to their case. It is reachable at `@modules/notes/factories` and is deliberately not exported from the module barrel, because it writes rows without going through the rules a service enforces.

## Key elements
- `NoteOverrides` (interface): the inputs a caller may vary.
  - `userId` is required and must be a 24-char hex string.
  - `title`, `body`, `status`, `id` and `publishedAt` are optional.
- `PinnedNote` (type): `Partial<NoteDocument>` with a required `_id: Types.ObjectId`. It is for seeds that must find the same row again.
- `makeNote(overrides)`: returns a `Partial<NoteDocument>` ready for `noteRepository.create`.
  - `userId` is converted to an `ObjectId`.
  - `title` defaults to `'A note'`.
  - `body` defaults to `'What this note says.'`.
  - `status` defaults to `NoteStatus.draft`.
  - `_id` is set (as an `ObjectId`) only when `id` is given.
  - `publishedAt` is included only when given.

## Relationships
- `./model`: imports the `NoteDocument` type, which shapes the return value and `PinnedNote`. It is a type-only import.
- `@types` (`src/types/index.ts`): supplies the `NoteStatus` enum, used for the `status` field and its `draft` default.
- `src/modules/notes/tests/factories.ts`: a related file in the notes tests. Its contents are not shown here, so this page does not describe how the two interact.

## Notes
- The result is a plain partial object and is not persisted. The caller passes it to `noteRepository.create`.
- Because it bypasses service rules, `makeNote` does not tie `status` to `publishedAt`. A non-draft status with no `publishedAt`, or the reverse, is accepted as given.
- `id` and `userId` go straight to `new Types.ObjectId(...)`. Mongoose throws on an invalid hex string.
- `makeNote` returns `Partial<NoteDocument>`, not `PinnedNote`, even when `id` is supplied.
