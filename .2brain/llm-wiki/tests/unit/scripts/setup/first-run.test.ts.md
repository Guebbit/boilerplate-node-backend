---
source: tests/unit/scripts/setup/first-run.test.ts
source_sha256: 6b8ce74ca0e966804e1336dca2c04de8afc53771dd651a2dd6c8bbb439ffd46e
context_sha256: de2f3fd3dbedac435bef9202917716305aa462137f02e3b7d06501cb2d77402f
generated_at: 2026-12-14T09:32:35.851161+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/setup/first-run.test.ts

## Purpose
A unit test guarding the property that `npm run setup` exists for: a fresh clone's `.env-example`, with every placeholder known to `fillableKeys` filled in, must boot. That is, `assertModuleConfig` must not throw under `NODE_ENV=development`.

## Key elements
- `everyRequiredKey()` — local helper. It collects, from `allConfigSlices(enabledModules)`, the name of every config field that has a `presence` rule, whether or not it has a placeholder.
- `withoutEnvironmentInThisFile(everyRequiredKey())` — called at module level. It clears those variables from the environment for this test file, so the test doesn't pick up values from the host.
- Test `'boots clean under NODE_ENV=development'`:
  - Reads the repo's `.env-example`.
  - Runs it through `fillPlaceholders(example, fillableKeys())`.
  - Parses the filled content with `dotenv`'s `parse`.
  - Applies the parsed values plus `NODE_ENV: 'development'` via `withEnvironmentOverrides`.
  - Asserts that `assertModuleConfig(enabledModules, APP_CONFIG_SLICES)` does not throw.

## Relationships
- `scripts/setup/environment-file.ts` — provides `fillPlaceholders`, which fills the placeholders in the example file's content.
- `scripts/setup/required-keys.ts` — provides `fillableKeys`, the set of keys that setup knows how to fill.
- `src/app/config.ts` — provides `APP_CONFIG_SLICES` (the app-tier slices validated in the test) and `allConfigSlices` (used to enumerate required keys).
- `src/kernel/module-config.ts` — provides `assertModuleConfig`, the validation under test.
- `src/modules.ts` — provides `enabledModules`, the modules whose config is validated.
- `tests/support/environment.ts` — provides `withEnvironmentOverrides` and `withoutEnvironmentInThisFile`, which isolate the environment.
- `tests/unit/scripts/ops/reencrypt.test.ts` — a neighbor in the graph. The test file itself shows no direct interaction with it.

## Notes
- The test reads `.env-example` through a relative path from `__dirname` (four levels up, to the repository root), so it depends on this file's location in the tree.
- If a module adds a required variable that has no placeholder in `.env-example` or isn't covered by `fillableKeys`, this test fails.
- Because `everyRequiredKey()` clears every key with a presence rule, only the filled example supplies values during the assertion.
