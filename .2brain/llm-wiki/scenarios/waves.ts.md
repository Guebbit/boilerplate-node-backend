---
source: scenarios/waves.ts
source_sha256: dcbb4c22bd920ffd9cb160a9ab93f8aca9403a2c2adda1b52f9230c21895fbf3
context_sha256: 127c3b082fa7b0f909eeade626bceb5a878dc60b0ddff73db9c05d3044ef5a9d
generated_at: 2026-12-14T07:06:24.755362+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/waves.ts

## Purpose
Generic dependency-wave ordering for a named set of async steps. It lets `scenarios/module-fixtures.ts` seed, for example, `products` after `locales` without a hand-written special case. A dependency name that isn't a key of the set is ignored, so a dependency survives its target being deleted: removing `locales` needs no edit to `products`' entry.

## Key elements
- `WaveEntry<T>`: interface for one step.
  - `run: () => Promise<T>` does the work.
  - `after?: readonly string[]` names other entries in the same set that must settle first.
- `waveOrder(entries)`: groups entry names into waves, returning `string[][]`.
  - Entries in a wave have no outstanding dependencies, so they can start together.
  - Each wave waits for all earlier waves.
  - Throws an `Error` ("scenario wave order: a cycle involves …") when no entry is ready, which means `after` contains a cycle.
- `runInWaves(entries)`: runs the steps wave by wave and returns a flat `T[]` of all results.
  - Steps within a wave run concurrently via `Promise.all`.
  - Waves run sequentially in a plain `for` loop.

## Relationships
- `scenarios/module-fixtures.ts` is the documented consumer. It uses this ordering to seed fixtures in dependency order, such as `products` after `locales`.
- `tests/unit/scenarios/waves.test.ts` is the unit test for this module.
- `scenarios/blank.ts` and `scenarios/furnished.scenario.ts` are graph neighbors. The file itself shows no direct interaction with them.

## Notes
- An `after` entry is "done" when it is no longer in the remaining set. A name that was never a key counts as done, so dangling dependencies are inert rather than errors.
- Results are ordered by wave. The order within a wave is not guaranteed.
- The cycle error lists every name still remaining, not only the names in the cycle. This includes entries that merely depend on the cycle.
