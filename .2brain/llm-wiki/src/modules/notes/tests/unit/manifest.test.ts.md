---
source: src/modules/notes/tests/unit/manifest.test.ts
source_sha256: ae90dcbd56c82ca8c8dab8ab7f72e49f23f6d70446b65e23eced1506df3022bd
context_sha256: 4bc7cdb667b5837a5a0a4635dc0166cc5f2356bda68e93ed752b565d4a3af1af
generated_at: 2026-12-25T00:25:54.049167+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/manifest.test.ts

## Purpose
Unit tests for the notes module manifest. They check what the manifest exposes to the application: its name and mount path, the public webhook projection, translatable fields, image targets, personal-data declarations, and rate-limit budgets. The module header says these are the pieces `account` and `users` call without importing the notes module.

## Key elements
- **`describe('the note manifest')`** covers the default export of the notes module (`../../module`):
  - `name` is `'notes'` and the only mount's `basePath` is `/notes`.
  - `publicEvents[NOTE_PUBLISHED].toPublicEvent(...)` turns a note-published payload into `{ eventType: 'note.published', data: { noteId, title } }`. The owner's `userId` is deliberately left out.
  - `translatables.note` has `fieldRules.shape` keys of exactly `['title']` and `collection` set to `'notes'`.
  - `imageTargets` has exactly one key, `'notes'`. The test title says this is the key the digest job names.
  - `personalData` has a first section named `'notes'` with an `erase` function, so it declares both an export and an erasure.
  - `rateLimits` is the same object (`toBe`) as `notesRateLimits`.
- **`describe('the creation budget')`** checks the first entry of `notesRateLimits`:
  - `environmentVariable` is `NODE_NOTE_RATE_LIMIT_MAX`.
  - `keyedBy` is `KEYED_BY_CREDENTIAL_OR_ACCOUNT`.
  - `skipSuccessfulRequests` is undefined.
  - `audited` is `true`.

## Relationships
- `src/modules/notes/module.ts`: the manifest under test (default import).
- `src/modules/notes/events.ts`: supplies `NOTE_PUBLISHED`, which indexes `publicEvents`.
- `src/modules/notes/rate-limits.ts`: supplies `notesRateLimits`, used for the identity check and the budget assertions.
- `src/infrastructure/http/middlewares/rate-limit.ts`: supplies the `KEYED_BY_CREDENTIAL_OR_ACCOUNT` constant that the budget's `keyedBy` is compared against.
- `tests/support/stub.ts`: supplies `asStub` (imported as `@tests/stub`), which builds a partial event payload cast to `never` for the projection test.

## Notes
- The projection test passes only `noteId`, `userId` and `title`, and asserts the output with `toEqual`. Any extra field in the public data, such as `userId`, would fail it.
- The test titled "spent by success" asserts that `skipSuccessfulRequests` is `undefined`, not that it is `false`.
