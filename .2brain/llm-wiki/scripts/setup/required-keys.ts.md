---
source: scripts/setup/required-keys.ts
source_sha256: 0dcb5768cb8f17162f9857855c4054d79fe6911a2f022f0aa5e53e003267a1c0
context_sha256: 0f0a4292e34a0cba27b6c975fe9e6a6fca1983fbb4aeea1eae8e4529b9265ae2
generated_at: 2026-12-29T05:09:28.298540+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/setup/required-keys.ts

## Purpose
Computes the list of environment variables that `npm run setup` is allowed to fill in. It derives the list from the boot gate's own config rules instead of keeping a second hand-maintained list. A new module's secret is covered automatically once its presence rule sets `minBytes`.

## Key elements
- `FillableKey` (interface): one fillable variable, with `key` (the env var name) and `placeholder` (the exact `.env` text that marks it as unset).
- `fillableKeys()`: walks every slice from `allConfigSlices(enabledModules)` and every field in each slice. It keeps a field only if its `presence` rule has a `placeholder` and a defined `minBytes`. It de-duplicates by field name in a `Map`, so a later slice's placeholder overwrites an earlier one for the same name. It returns an array of `FillableKey`.

## Relationships
- `src/app/config.ts`: supplies `allConfigSlices`, which combines the app-level and module config slices.
- `src/modules.ts`: supplies `enabledModules`, which is passed to `allConfigSlices` so only enabled modules' fields count.
- The module doc comment says this mirrors how `assertModuleConfig` (`kernel/module-config.ts`) folds module-declared and app-level slices together.
- `scripts/setup/environment-file.ts` and `scripts/setup/index.ts` are graph neighbors. The file itself shows no import from or to them, so their use of `fillableKeys` is not visible here.
- Tests `required-keys.test.ts`, `first-run.test.ts` and `reencrypt.test.ts` are related in the graph. This file doesn't show what they assert.

## Notes
- Fields with no `placeholder`, such as `NODE_URL` and `NODE_CORS_ORIGIN`, are excluded. They name no wrong value to replace.
- RabbitMQ's `guest` login is excluded on purpose. A deployment refuses it, but it is correct on a developer's machine, so the operator decides.
- `minBytes` is what marks a key as one the operator generates. A placeholder without `minBytes` is not fillable.
