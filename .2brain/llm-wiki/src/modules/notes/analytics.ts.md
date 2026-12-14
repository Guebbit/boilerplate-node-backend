---
source: src/modules/notes/analytics.ts
source_sha256: 8a45c161a5a047fe5b12313a7d08a37572a2684654c7f72d2eb2b69759b1933b
context_sha256: 331829c9b232661466b24657dc2c5d3b96429f8de3ba57f90949876fedbb4f5a
generated_at: 2026-12-14T08:11:32.322699+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/analytics.ts

## Purpose
Declares the analytics event names the `notes` module fires and registers them with the analytics port's app-wide event-name union. The union grows with whichever modules are enabled. Per the file header, this module fires one event, `note_published`, when a publish lands. The header also says to delete the file if the module reports nothing to analytics, and to drop the `emitAnalyticsEvent` call along with it.

## Key elements
- `notesAnalyticsEvents`: re-exported from `./rules.generated`. The source comment says it is generated from `rules.yaml`.
- Module augmentation of `@infrastructure/observability/analytics`: adds a `notes` key to `AnalyticsEventMap`. Its type is the union of the values of `notesAnalyticsEvents`.

## Relationships
- `src/modules/notes/services/transition.ts` is a graph neighbor. This file's contents don't show how the two interact.
- `src/modules/notes/tests/unit/analytics.test.ts` and `tests/unit/infrastructure/observability/analytics.test.ts` are neighbors that likely test this behavior. The file content doesn't confirm the details.

## Notes
- The file has no runtime logic of its own, only a re-export and a type-level augmentation.
- The event names come from `./rules.generated`, which the source comment says is generated from `rules.yaml`. Edit the names in `rules.yaml`, not here.
- The augmentation targets `@infrastructure/observability/analytics`, the analytics port.
- Naming conventions are documented in `docs/understand/analytics.md#naming`.
