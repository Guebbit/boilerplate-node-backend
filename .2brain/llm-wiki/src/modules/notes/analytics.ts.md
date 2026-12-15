---
source: src/modules/notes/analytics.ts
source_sha256: 8a45c161a5a047fe5b12313a7d08a37572a2684654c7f72d2eb2b69759b1933b
context_sha256: 331829c9b232661466b24657dc2c5d3b96429f8de3ba57f90949876fedbb4f5a
generated_at: 2026-12-14T11:57:14.706893+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/analytics.ts

## Purpose
Declares the analytics event names the `notes` module fires and registers them into the app-wide analytics event-name union. It does this through TypeScript module augmentation of the analytics port, so the union grows with whichever modules are enabled. The module's one event is `note_published`, fired when a publish lands.

## Key elements
- `notesAnalyticsEvents` — re-exported from `./rules.generated`. The event names are generated from `rules.yaml`.
- `declare module '@infrastructure/observability/analytics'` — augments `AnalyticsEventMap` with a `notes` key. Its type is the union of the values of `notesAnalyticsEvents`.

## Relationships
- `src/modules/notes/services/transition.ts` is a graph neighbor. The header says `note_published` fires when a publish lands, and the header's delete instructions mention an `emitAnalyticsEvent` call. The file doesn't show that call, so the exact wiring is in the neighbor.
- `src/modules/notes/tests/unit/analytics.test.ts` and `tests/unit/infrastructure/observability/analytics.test.ts` are neighbor tests. The first is module-level and the second is infrastructure-level. This file doesn't show what they assert.

## Notes
- Event names come from generated code (`./rules.generated`). Change `rules.yaml` instead of editing names here.
- The file has no runtime logic of its own. It only re-exports and declares types.
- Delete this file if the module reports nothing to analytics, and remove the `emitAnalyticsEvent` call too.
- Naming conventions are documented in `docs/understand/analytics.md#naming`.
