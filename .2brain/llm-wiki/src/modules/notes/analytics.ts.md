---
source: src/modules/notes/analytics.ts
source_sha256: 8a45c161a5a047fe5b12313a7d08a37572a2684654c7f72d2eb2b69759b1933b
context_sha256: 1ff3a04d94dee0f7c13656ec239fa4e26c0f14837e38953868afc1c4f702afc6
generated_at: 2026-12-25T00:22:36.046552+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/analytics.ts

## Purpose
Declares the analytics event names the `notes` module fires. It augments the analytics port's name map, so the app-wide event-name union grows when the module is enabled. The module doc says the one event here is `note_published`, fired when a publish lands. The file can be deleted if the module reports nothing to analytics. In that case the `emitAnalyticsEvent` call must be dropped too.

## Key elements
- `notesAnalyticsEvents` (re-export): re-exported from `./rules.generated`. Its doc comment says the names are generated from `rules.yaml`.
- `declare module '@infrastructure/observability/analytics'`: a module augmentation. It adds a `notes` key to `AnalyticsEventMap`. The key's type is the union of the values of `notesAnalyticsEvents`.

## Relationships
- `src/modules/notes/services/transition.ts`: the file doesn't import it. It is presumably where the publish happens and the event is emitted through `emitAnalyticsEvent`. That is inferred from the module doc and not visible in this file.
- `tests/unit/infrastructure/observability/analytics.test.ts`: the file doesn't import it. It is a test of the analytics infrastructure, and it is not shown how it uses this file.

## Notes
- The file has no runtime logic of its own, only a re-export and a type augmentation. Edit event names in `rules.yaml` and not here, because the values are generated.
- It imports `notesAnalyticsEvents` from `./rules.generated` and extends `AnalyticsEventMap` from `@infrastructure/observability/analytics`.
- It is documented in `docs/understand/analytics.md#naming`.
