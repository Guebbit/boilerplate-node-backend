---
source: src/modules/notes/tests/unit/manifest.test.ts
source_sha256: ae90dcbd56c82ca8c8dab8ab7f72e49f23f6d70446b65e23eced1506df3022bd
context_sha256: 4bc7cdb667b5837a5a0a4635dc0166cc5f2356bda68e93ed752b565d4a3af1af
generated_at: 2026-12-24T04:29:21.304959+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/manifest.test.ts

## Purpose
Unit tests for the notes module manifest (the default export of `module.ts`). They check what the manifest hands to the application: its name and mount path, the public webhook projection, translatable fields, image targets, personal-data declarations, and rate limits. The module doc comment says these are also the pieces `account` and `users` call without importing this module.

## Key elements
- **`describe('the note manifest')`** has six tests:
  - The module is named `notes` and mounted at `/notes` only.
  - `publicEvents[NOTE_PUBLISHED].toPublicEvent` turns a note-published payload into `{ eventType: 'note.published', data: { noteId, title } }`. The owner's `userId` is deliberately left out.
  - `translatables.note` has `fieldRules.shape` keys of exactly `['title']`, and its collection is `notes`.
  - `imageTargets` has exactly one key, `notes`. The test name says this is the key the digest job names.
  - `personalData` has a first section named `notes` whose `erase` is a function. The test name calls this the export and erasure halves.
  - The manifest's `rateLimits` is the same reference as `notesRateLimits`.
- **`describe('the creation budget')`** checks the first entry of `notesRateLimits`:
  - `environmentVariable` is `NODE_NOTE_RATE_LIMIT_MAX`.
  - `keyedBy` is `KEYED_BY_CREDENTIAL_OR_ACCOUNT`.
  - `skipSuccessfulRequests` is undefined.
  - `audited` is `true`.

## Relationships
- `src/modules/notes/module.ts`: the manifest under test.
- `src/modules/notes/events.ts`: supplies `NOTE_PUBLISHED`, the key into `publicEvents`.
- `src/modules/notes/rate-limits.ts`: supplies `notesRateLimits`, which the tests compare to the manifest's `rateLimits` and inspect.
- `src/infrastructure/http/middlewares/rate-limit.ts`: supplies the `KEYED_BY_CREDENTIAL_OR_ACCOUNT` constant used in the keying assertion.
- `tests/support/stub.ts`: supplies `asStub`, which builds a partial event payload cast as `never` for the projection test.

## Notes
- The test comment on `skipSuccessfulRequests` being undefined is phrased as "spent by success". In other words, successful requests count against the budget.
- The tests use only the first element of `personalData` and `notesRateLimits`, so any additional entries are not covered.
