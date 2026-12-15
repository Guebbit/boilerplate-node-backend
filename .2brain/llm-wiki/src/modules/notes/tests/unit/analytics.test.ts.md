---
source: src/modules/notes/tests/unit/analytics.test.ts
source_sha256: 8283ccd35f65b785407c65082d0b8da29d2a5ed0fba18f807be0402ca8b5701f
context_sha256: 0c9b2729a7910a2525a81894e6ca1183ddc9be6e4198eac5d2211fdb07c6cdd7
generated_at: 2026-12-14T12:06:32.910487+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/tests/unit/analytics.test.ts

## Purpose
Unit test that pins the notes module's analytics event vocabulary string by string. The constant's name can be refactored freely, but the emitted string is what Umami keys its series on, so changes to it must be deliberate.

## Key elements
- **Spelling test**: asserts `notesAnalyticsEvents` equals exactly `{ NOTE_PUBLISHED: 'note_published' }`. Adding, removing, or renaming an event or its string fails this test.
- **Union registration test**: assigns `notesAnalyticsEvents.NOTE_PUBLISHED` to a variable typed `AnalyticsEventMap['notes']`, then checks it equals `'note_published'`. The real check happens at type-check time. If the `declare module` augmentation is dropped, the assignment stops compiling.

## Relationships
- Imports `notesAnalyticsEvents` from `src/modules/notes/analytics.ts`, the module under test.
- Imports the type `AnalyticsEventMap` from `src/infrastructure/observability/analytics/index.ts`. The `'notes'` key of that map is populated by the notes module's `declare module` augmentation.

## Notes
- The second test only guards the augmentation under type-checking. A runtime-only run (for example, transpile-only) will not catch a missing augmentation.
- Updating the vocabulary test means changing the series names the dashboards see, so coordinate with whoever owns those dashboards.
