---
source: src/modules/notes/tests/unit/manifest.test.ts
source_sha256: f6dc17c3ffede296651c7bb2a2f64a6a8e1611f03eb24fc25b491c4fdd0239a9
context_sha256: 4625c9b40f916cc7b0e3a85a55c4df94d272a010d6d1ea2cd6571ffccc7c99bd
generated_at: 2026-12-14T08:19:13.530285+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/manifest.test.ts

## Purpose
Unit tests for the notes module manifest (the default export of `module.ts`). They check what the manifest exposes to the application: its name and mount path, the public webhook projection, translatable fields, image targets, personal-data hooks, and rate limits. These are the pieces that the `account` and `users` modules call without importing the notes module directly.

## Key elements
- **`describe('the note manifest')`**, with these tests:
  - Name is `notes` and the only mount base path is `/notes`.
  - `publicEvents[NOTE_PUBLISHED].toPublicEvent` turns a stubbed event into `{ eventType: 'note.published', data: { noteId, title } }`. `userId` (the owner) is deliberately left out.
  - `translatables.note` has `title` as its only field rule, and its collection is `notes`.
  - `imageTargets` has exactly one key, `notes`.
  - `personalData` has a section named `notes` with an `erase` function, so both export and erasure are declared.
  - `module.rateLimits` is the same reference as `notesRateLimits`.
- **`describe('the creation budget')`**: the first entry of `notesRateLimits` uses env var `NODE_NOTE_RATE_LIMIT_MAX`. It is keyed by "the authenticated account", has `skipSuccessfulRequests` undefined, and has `audited: true`.

## Relationships
- `../../module`: the manifest under test.
- `../../events`: provides the `NOTE_PUBLISHED` key used to look up the public event projection.
- `../../rate-limits`: provides `notesRateLimits`, which is checked for identity against the manifest and inspected directly.
- `@tests/stub` (`tests/support/stub.ts`): `asStub<never>` builds a partial event payload for the projection test.

## Notes
- The `toPublicEvent` input is a partial object cast through `asStub<never>`. It only has `noteId`, `userId` and `title`.
- The `skipSuccessfulRequests` assertion is `toBeUndefined`. The test name says the budget is "spent by success", so the limit counts successful requests too.
- The image-target test names the `notes` key as the one "the digest job names", but the test only checks the key list.
