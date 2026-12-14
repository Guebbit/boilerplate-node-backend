---
source: src/modules/notes/tests/unit/analytics.test.ts
source_sha256: 8283ccd35f65b785407c65082d0b8da29d2a5ed0fba18f807be0402ca8b5701f
context_sha256: 0c9b2729a7910a2525a81894e6ca1183ddc9be6e4198eac5d2211fdb07c6cdd7
generated_at: 2026-12-14T08:18:50.621277+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/analytics.test.ts

## Purpose
Unit test that pins the notes module's analytics event vocabulary. Event names are refactorable as constants, but the string values are what Umami keys its series on, so the test fixes them exactly. It also checks that the module's events are registered in the app-wide analytics type union.

## Key elements
- **`'spells every event exactly as the dashboards expect'`**: asserts `notesAnalyticsEvents` deep-equals `{ NOTE_PUBLISHED: 'note_published' }`. Adding, removing, or renaming an event or string fails this test.
- **`'registers its events in the app-wide union'`**: assigns `notesAnalyticsEvents.NOTE_PUBLISHED` to a variable typed `AnalyticsEventMap['notes']`, then asserts it equals `'note_published'`.

## Relationships
- Imports `notesAnalyticsEvents` from `src/modules/notes/analytics.ts` (via `../../analytics`), which is the object under test.
- Imports the type `AnalyticsEventMap` from `src/infrastructure/observability/analytics/index.ts`. The `'notes'` key of that map is expected to be populated by the `declare module` augmentation in the notes analytics file.

## Notes
- The union-registration check is effectively a type-level test. The file's comment says it is checked at type-check time, because dropping the `declare module` augmentation still compiles on its own. The runtime `expect` only re-confirms the string.
- The type import uses `import type`, so it has no runtime effect.
- Changing an event string here means existing Umami dashboards and series will no longer match.
