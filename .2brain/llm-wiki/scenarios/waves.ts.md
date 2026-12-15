---
source: scenarios/waves.ts
source_sha256: dcbb4c22bd920ffd9cb160a9ab93f8aca9403a2c2adda1b52f9230c21895fbf3
context_sha256: 127c3b082fa7b0f909eeade626bceb5a878dc60b0ddff73db9c05d3044ef5a9d
generated_at: 2026-12-14T09:55:23.909670+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/waves.ts

## Purpose
Generic dependency-wave ordering for a named set of async steps. It lets `scenarios/module-fixtures.ts` seed one module's data after another (e.g. `products` after `locales`) without a hand-written special case. A dependency on a name that isn't a key of the set is ignored, so a dependency survives its target being deleted.

## Key elements
- `WaveEntry<T>`: interface for one step. `run` is an async function returning `T`. `after` is an optional list of names from the same set that must settle first.
- `waveOrder(entries)`: groups entry names into waves. Everything in a wave can start together, and each wave waits for all earlier ones. It repeatedly picks entries whose `after` names are no longer remaining. It throws an `Error` if no entry is ready while some remain (a cycle).
- `runInWaves(entries)`: runs the waves from `waveOrder` in order. Steps within a wave run concurrently via `Promise.all`, and waves run sequentially. It returns all results flattened.

## Relationships
- `scenarios/module-fixtures.ts`: the documented consumer. It uses this ordering to seed `products` after `locales`.
- `tests/unit/scenarios/waves.test.ts`: the unit test for this file.
- `scenarios/blank.ts` and `scenarios/furnished.scenario.ts`: graph neighbors. Nothing in this file shows how they interact with it.

## Notes
- A dangling `after` name (not a key of `entries`) is inert and does not throw. This is what lets a dependency outlive the deletion of its target.
- Results from `runInWaves` follow wave order, but the order within a wave is not guaranteed to match any particular entry order.
- Only an unresolvable cycle throws. The error message is `scenario wave order: a cycle involves ...` and lists every entry still remaining, not just those in the cycle.
- The implementation uses a plain `for` loop with `await` rather than a `.reduce()` chain, for readability.
