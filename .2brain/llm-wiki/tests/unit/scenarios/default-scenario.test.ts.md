---
source: tests/unit/scenarios/default-scenario.test.ts
source_sha256: fbd505e59f6796bb750abc83cc1354ebaba722cdd4f41a09952bb95ab687d36b
context_sha256: 6afe633084b8e856a94b5f8eec96d089dd340e23121403693e918097fff7be4a
generated_at: 2026-12-14T14:02:32.696721+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/default-scenario.test.ts

## Purpose
Unit test for `DEFAULT_SCENARIO`, the scenario name used when a caller doesn't name one: `furnished` if it is registered, otherwise `blank`. The real generated registry depends on whatever tree the suite runs in, so each case swaps in a stub registry and reads the answer through the public constant.

## Key elements
- `stub` — minimal scenario stand-in (`seed` resolving to `[]`, empty `subjects`). The registry only needs to carry the name.
- `defaultOver(names)` — helper that, inside `jest.isolateModulesAsync`, mocks the generated scenarios module so `scenarioFixtures` maps each given name to `stub`. It then imports `@scenarios/index` and returns its `DEFAULT_SCENARIO`. Afterwards it calls `jest.dontMock` on the generated module.
- Test: `['furnished', 'blank']` gives `'furnished'`.
- Test: an empty registry gives `'blank'`.

## Relationships
- Imports `DEFAULT_SCENARIO` from `scenarios/index.ts` (via the `@scenarios/index` alias). That module computes the constant from the registry at import time, and is the only module under test.

## Notes
- `isolateModulesAsync` gives each import its own module registry, so `DEFAULT_SCENARIO` is recomputed per case and the real registry is not disturbed.
- Only `furnished` is checked for presence. The `blank` fallback is tested with an empty registry, so `blank` need not be registered.
