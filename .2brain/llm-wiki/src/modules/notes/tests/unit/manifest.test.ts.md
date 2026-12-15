---
source: src/modules/notes/tests/unit/manifest.test.ts
source_sha256: f6dc17c3ffede296651c7bb2a2f64a6a8e1611f03eb24fc25b491c4fdd0239a9
context_sha256: 4625c9b40f916cc7b0e3a85a55c4df94d272a010d6d1ea2cd6571ffccc7c99bd
generated_at: 2026-12-14T12:07:15.236437+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/manifest.test.ts

## Purpose
Unit tests for the notes module manifest. They check what the manifest exposes to the application: its name and mount path, the public webhook projection, the translatable fields, the image target key, the personal-data declaration, and its rate limits. The test file's header says these are the pieces `account` and `users` call without importing the notes module.

## Key elements
- **`describe('the note manifest')`** checks the default export of the notes module file (imported as `module`):
  - `name` is `'notes'`, and `mounts` has a single `basePath` of `/notes`.
  - `publicEvents[NOTE_PUBLISHED].toPublicEvent(...)` returns `{ eventType: 'note.published', data: { noteId, title } }`. The owner's `userId` is deliberately left out.
  - `translatables.note` has only `title` in `fieldRules.shape`, and its `collection` is `'notes'`.
  - `imageTargets` has exactly one key, `'notes'`. The test title says this is the key the digest job names.
  - `personalData` has a first section named `'notes'` with an `erase` function, so it covers both export and erasure.
  - `rateLimits` is the same reference as `notesRateLimits`.
- **`describe('the creation budget')`** checks the first entry of `notesRateLimits`:
  - `environmentVariable` is `NODE_NOTE_RATE_LIMIT_MAX`.
  - `keyedBy` is `'the authenticated account'`.
  - `skipSuccessfulRequests` passes `toBeUndefined`, so a success spends the budget.
  - `audited` is `true`.

## Relationships
- `src/modules/notes/module.ts`: the manifest under test, imported as `module`.
- `src/modules/notes/events.ts`: supplies `NOTE_PUBLISHED`, the key into `publicEvents`.
- `src/modules/notes/rate-limits.ts`: supplies `notesRateLimits`, used for the identity check and the budget assertions.
- `tests/support/stub.ts`: supplies `asStub` (imported as `@tests/stub`). It builds the partial `{ noteId, userId, title }` event payload, cast as `never` for `toPublicEvent`.

## Notes
- The payload uses 24-character strings (`'a'.repeat(24)`) for the ids. They look like Mongo-style ids, but the test doesn't say so.
- The `personalData` assertion casts the value to `{ section: string; erase?: unknown }[]` and only inspects the first entry.
