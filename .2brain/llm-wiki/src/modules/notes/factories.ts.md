---
source: src/modules/notes/factories.ts
source_sha256: ad06a4383a23f2f45f4f3ddbca3ec6d3b08d461c4d23018bf248083f4cc6b7e0
context_sha256: 5d30c96c0b070917e6068af61242209a075d07e7cb3141d0009dc3095048385e
generated_at: 2026-12-14T11:59:39.870701+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/factories.ts

## Purpose
Test and seed fixture builder for the notes module. It builds one draft note with every field defaulted, so callers only specify what they care about. It is reachable at `@modules/notes/factories` and deliberately kept out of the module barrel, because it writes rows without going through the rules a service enforces.

## Key elements
- `NoteOverrides` (interface): the inputs a caller may vary.
  - `userId` is required and must be a 24-char hex string.
  - `title`, `body`, `status`, `id` and `publishedAt` are optional.
- `PinnedNote` (type): `Partial<NoteDocument>` with `_id` required as a `Types.ObjectId`. It is for seeds that must find the same row again.
- `makeNote(overrides)`: returns a `Partial<NoteDocument>` ready for `noteRepository.create`. Defaults:
  - `title`: `'A note'`
  - `body`: `'What this note says.'`
  - `status`: `NoteStatus.draft`
  - `userId` is converted to a `Types.ObjectId`.
  - `_id` is set from `id` only when `id` is given.
  - `publishedAt` is included only when given.

## Relationships
- `./model`: imports the `NoteDocument` type, which shapes the factory's return value and `PinnedNote`.
- `@types` (`src/types/index.ts`): supplies the `NoteStatus` enum, used for the `status` override and the `draft` default.
- `scenarios/notes.ts` and `src/modules/notes/tests/factories.ts` are graph neighbors. The file content doesn't show how they use it. The header says the factories serve tests and seeds.

## Notes
- `makeNote` returns a plain object. It does not persist anything or enforce service rules.
- It always yields a draft unless `status` is overridden. Passing `publishedAt` does not change `status`.
- `PinnedNote` is exported, but `makeNote` is not typed to return it. Its return type is `Partial<NoteDocument>`, so `_id` isn't guaranteed at the type level.
- `id` and `userId` are passed straight to `new Types.ObjectId(...)`, so they must be valid 24-char hex strings.
