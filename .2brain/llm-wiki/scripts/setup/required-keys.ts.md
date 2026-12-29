---
source: scripts/setup/required-keys.ts
source_sha256: 0dcb5768cb8f17162f9857855c4054d79fe6911a2f022f0aa5e53e003267a1c0
context_sha256: 0f0a4292e34a0cba27b6c975fe9e6a6fca1983fbb4aeea1eae8e4529b9265ae2
generated_at: 2026-12-29T05:56:12.024150+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/setup/required-keys.ts

## Purpose
Defines which environment variables `npm run setup` is allowed to fill in. Instead of keeping a separate hand-written list, it derives the set from the boot gate's own config rules. A new module's secret is covered automatically as long as its presence rule declares `minBytes`.

## Key elements
- `FillableKey` (interface): one fillable variable, with `key` (the env var name) and `placeholder` (the exact text in `.env` that marks it as unset).
- `fillableKeys()`: walks `allConfigSlices(enabledModules)` and reads each slice's `fields`. It keeps a field only if its `presence` rule has a `placeholder` and a defined `minBytes`. It de-duplicates by field name in a `Map`, so a later slice with the same name overwrites the earlier placeholder. It returns the result as a `FillableKey[]`.

## Relationships
- `src/app/config.ts`: supplies `allConfigSlices`, which merges the app-level and module config slices.
- `src/modules.ts`: supplies `enabledModules`, so only enabled modules contribute keys.
- The module doc comment says this mirrors how `assertModuleConfig` (`kernel/module-config.ts`) combines module-declared and app-level slices.
- The neighbor files `scripts/setup/environment-file.ts` and `scripts/setup/index.ts`, and the tests in `tests/unit/scripts/setup/` and `tests/unit/scripts/ops/reencrypt.test.ts`, are linked in the dependency graph. This file's contents don't show how they use it.

## Notes
- Fields without a `placeholder` are deliberately excluded. `NODE_URL` and `NODE_CORS_ORIGIN` have no wrong value to replace.
- RabbitMQ's `guest` login is also excluded. The boot gate refuses it in a deployment, but it is correct on a developer's machine, so it stays the operator's decision.
- Both conditions are required: a `placeholder` alone is not enough. The field must also have `minBytes`, which marks it as a key the operator generates.
