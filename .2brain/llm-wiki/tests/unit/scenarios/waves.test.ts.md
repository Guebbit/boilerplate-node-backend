---
source: tests/unit/scenarios/waves.test.ts
source_sha256: 83fd463a3fe59a416f32d3d31a2e1838f9aeed8acbd08606a7afde56ec8e0c33
context_sha256: 73969c7a52d4757000adc3145ded742113bfd2432403514701260caa55fdb0f3
generated_at: 2026-12-14T14:04:11.440861+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/waves.test.ts

## Purpose
Unit tests for `scenarios/waves.ts`, the generic `after`-graph scheduler that `scenarios/module-fixtures.ts` uses to seed `products` after `locales`. The tests need no database. They exercise ordering and execution against hand-made entries.

## Key elements
- `recording(log, name, after?)`: test helper that builds a `WaveEntry<string>`. Its `run` pushes `name` onto a shared `log` array and resolves with `name`. This lets tests observe actual execution order.
- `describe('waveOrder')`: checks the pure ordering function.
  - An entry with no dependencies lands in the first wave.
  - A dependent entry lands in a later wave than its dependency.
  - Independent entries share one wave.
  - An `after` name that is absent from the table is ignored.
  - A cycle throws an error that names every stuck entry (matches `/a, b|b, a/`).
- `describe('runInWaves')`: checks execution.
  - A later wave runs only after the earlier one has settled. This is verified through the log order.
  - Results from all waves are flattened into one array, in wave order.

## Relationships
- Imports `runInWaves`, `waveOrder` and the `WaveEntry` type from `@scenarios/waves` (`scenarios/waves.ts`), which is the only module under test and its only graph neighbor.

## Notes
- An `after` name missing from the table is treated as satisfied. This is deliberate: removing the `locales` entry must not require editing the `products` entry.
- `waveOrder` returns arrays of entry names (`string[][]`), and `runInWaves` resolves to the flattened results of each entry's `run`.
- The cycle test accepts either name order in the error message, so the message format is only loosely pinned.
