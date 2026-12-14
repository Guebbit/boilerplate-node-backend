---
source: tests/unit/scenarios/default-scenario.test.ts
source_sha256: fbd505e59f6796bb750abc83cc1354ebaba722cdd4f41a09952bb95ab687d36b
context_sha256: 6afe633084b8e856a94b5f8eec96d089dd340e23121403693e918097fff7be4a
generated_at: 2026-12-14T09:17:30.319618+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/default-scenario.test.ts

## Purpose
Unit tests for `DEFAULT_SCENARIO`, the scenario name used when a caller names none: `furnished` if the registry contains it, otherwise `blank`. The test replaces the generated scenario registry for each case, since the real one depends on whatever tree the suite runs in. It reads the answer through the public constant so the precedence is tested as callers see it.

## Key elements
- `stub` — a minimal scenario stand-in (`seed` resolving to `[]`, empty `subjects`). The registry only needs to carry the name.
- `defaultOver(names)` — async helper that returns `DEFAULT_SCENARIO` as `scenarios/index.ts` computes it over a fake registry containing only `names`. It does this by:
  - using `jest.isolateModulesAsync` so the import gets its own module registry;
  - mocking `@scenarios/scenarios.generated` with `jest.doMock`, so `scenarioFixtures` maps each name to `stub`;
  - dynamically importing `@scenarios/index` and capturing `DEFAULT_SCENARIO`;
  - calling `jest.dontMock` afterwards to remove the mock.
- Test cases in `describe('DEFAULT_SCENARIO')`:
  - registry `['furnished', 'blank']` resolves to `'furnished'`;
  - empty registry resolves to `'blank'`.

## Relationships
- Imports `@scenarios/index` (`scenarios/index.ts`) and reads its `DEFAULT_SCENARIO` export. This is the code under test.

## Notes
- The import must be dynamic and inside `isolateModulesAsync`. `DEFAULT_SCENARIO` is computed when the module loads, so a static import would use the real generated registry and cache it.
- `jest.doMock` is used rather than a hoisted `jest.mock`, so each case can supply a different registry.
- The empty-registry case shows that the `blank` fallback does not require `blank` to be registered. Only `furnished` is checked for.
