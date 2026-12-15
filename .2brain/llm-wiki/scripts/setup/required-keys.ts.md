---
source: scripts/setup/required-keys.ts
source_sha256: 8230f2ba05b4b48b0ad4c8eac87ce72c6f9a176f877f253343e49bed87f410d9
context_sha256: 0f0a4292e34a0cba27b6c975fe9e6a6fca1983fbb4aeea1eae8e4529b9265ae2
generated_at: 2026-12-14T10:15:39.060960+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/setup/required-keys.ts

## Purpose
Computes the list of environment variables that `npm run setup` is able to fill in. It reads the boot gate's own config slices instead of keeping a separate list, so a new module's secret is covered automatically.

## Key elements
- `FillableKey` (interface): one variable, with `key` (the env var name) and `placeholder` (the exact text in `.env` that marks it as unset).
- `fillableKeys()`: walks `allConfigSlices(enabledModules)` and collects each field whose `presence` rule has a `placeholder`. It de-duplicates by field name in a `Map` and returns `FillableKey[]`.

## Relationships
- **`src/app/config.ts`**: provides `allConfigSlices`, which combines the app-level and module-declared config slices.
- **`src/modules.ts`**: provides `enabledModules`, which scopes the slices to the modules that are enabled.
- The other neighbors (`environment-file.ts`, `index.ts`, and the three test files, including `required-keys.test.ts`) sit alongside this file in the dependency graph. Their code is not shown here, so this page does not describe how they use it.

## Notes
- Fields with no `placeholder` in their presence rule (e.g. `NODE_URL`, `NODE_CORS_ORIGIN`) are left out on purpose. They have no wrong value to replace, only a missing one, so they stay the operator's decision.
- Because the map is keyed by name, a variable that appears in more than one slice appears once. The later slice's placeholder overwrites the earlier one.
