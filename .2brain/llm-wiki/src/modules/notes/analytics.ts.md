---
source: src/modules/notes/analytics.ts
source_sha256: 8a45c161a5a047fe5b12313a7d08a37572a2684654c7f72d2eb2b69759b1933b
context_sha256: 1ff3a04d94dee0f7c13656ec239fa4e26c0f14837e38953868afc1c4f702afc6
generated_at: 2026-12-24T23:33:32.835447+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/analytics.ts

## Purpose
Declares the analytics event names the `notes` module fires. It augments the analytics port's name map, so the app-wide event-name union grows when this module is enabled. The module doc says the one event here is `note_published`, fired when a publish lands. The file's own comment says to delete it if the module reports nothing to analytics, and to drop the `emitAnalyticsEvent` call too.

## Key elements
- `notesAnalyticsEvents` is re-exported from `./rules.generated`. The doc comment says the names are generated from `rules.yaml`.
- `declare module '@infrastructure/observability/analytics'` is a module augmentation. It adds a `notes` key to `AnalyticsEventMap`.
  - The key's type is the union of the values of `notesAnalyticsEvents`.
  - The file has no runtime logic beyond the re-export.

## Relationships
- `src/modules/notes/services/transition.ts` is a graph neighbor. It is presumably where the publish transition emits `note_published` through `emitAnalyticsEvent`, but this file doesn't show that call.
- `tests/unit/infrastructure/observability/analytics.test.ts` is a graph neighbor. It tests the analytics port that this file augments.

## Notes
- Edit `rules.yaml`, not this file, to change event names. The names are generated.
- The file's `@see` points to `docs/understand/analytics.md#naming` for naming conventions.
