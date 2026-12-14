---
source: scripts/setup/required-keys.ts
source_sha256: 8230f2ba05b4b48b0ad4c8eac87ce72c6f9a176f877f253343e49bed87f410d9
context_sha256: 0f0a4292e34a0cba27b6c975fe9e6a6fca1983fbb4aeea1eae8e4529b9265ae2
generated_at: 2026-12-14T07:25:57.953862+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/setup/required-keys.ts

## Purpose
Computes the list of environment variables that `npm run setup` is allowed to fill in. It reads the boot gate's own config slices instead of keeping a separate list, so a newly added module's secret is covered automatically.

## Key elements
- `FillableKey` (interface): one fillable variable, with `key` (the env var name) and `placeholder` (the exact text in `.env` that marks it as unset).
- `fillableKeys()`: walks `allConfigSlices(enabledModules)` and, for every field whose `presence` rule has a `placeholder`, records `name` → `placeholder` in a `Map`. It returns the result as `FillableKey[]`.

## Relationships
- Imports `allConfigSlices` from `src/app/config.ts`. This is the same app-level and module-declared slice folding that `assertModuleConfig` does at boot.
- Imports `enabledModules` from `src/modules.ts`, so only enabled modules contribute keys.
- The neighbors `scripts/setup/index.ts` and `scripts/setup/environment-file.ts` sit in the same setup folder. Based on the graph, they are the likely consumers of this list.
- Tests that cover it or depend on it: `tests/unit/scripts/setup/required-keys.test.ts`, `tests/unit/scripts/setup/first-run.test.ts`, and `tests/unit/scripts/ops/reencrypt.test.ts`.

## Notes
- Fields with no `placeholder` (e.g. `NODE_URL`, `NODE_CORS_ORIGIN`) are deliberately excluded. They have no wrong value to replace, only a missing one, so setup leaves them to the operator.
- The `Map` keyed by name de-duplicates variables that appear in more than one slice. If the same name appears twice, the later placeholder wins.
