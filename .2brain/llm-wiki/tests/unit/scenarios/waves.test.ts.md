---
source: tests/unit/scenarios/waves.test.ts
source_sha256: 83fd463a3fe59a416f32d3d31a2e1838f9aeed8acbd08606a7afde56ec8e0c33
context_sha256: 73969c7a52d4757000adc3145ded742113bfd2432403514701260caa55fdb0f3
generated_at: 2026-12-14T09:19:01.939848+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/waves.test.ts

## Purpose
Unit tests for `scenarios/waves.ts`, the generic `after`-graph scheduler that `scenarios/module-fixtures.ts` uses to seed `products` after `locales`. No database is involved: the tests exercise a pure ordering function and its runner against hand-made entries.

## Key elements
- `recording(log, name, after?)`: test helper that builds a `WaveEntry<string>`. Its `run` pushes `name` into the shared `log` and resolves to `name`, so tests can check both execution order and returned results.
- `describe('waveOrder')`: checks the computed wave grouping:
  - An entry with no dependencies lands in the first wave.
  - A dependent entry lands in the wave after its dependency settles (`[['locales'], ['products']]`).
  - Independent entries share one wave (`[['addresses', 'wishlist']]`).
  - An `after` name that is absent from the table is ignored, so `products` depending on a missing `locales` still runs in the first wave.
  - A cycle throws an error naming every stuck entry (matches `/a, b|b, a/`).
- `describe('runInWaves')`: checks execution:
  - A later wave runs only after the earlier wave has settled (log is `['locales', 'products']`).
  - Results from all waves are flattened into one array, in wave order.

## Relationships
- Imports `runInWaves`, `waveOrder` and the `WaveEntry` type from `@scenarios/waves` (`scenarios/waves.ts`), the only module under test and the only graph neighbor.

## Notes
- Tolerating an `after` name missing from the table is deliberate. Deleting the `locales` entry must not require editing the `products` entry.
- The cycle assertion accepts either name order, so it does not depend on entry ordering in the error message.
