---
source: tests/unit/scripts/setup/first-run.test.ts
source_sha256: 8ad52143dcde311d84b3ad3ec94ba774d2396699813f827ef3daa3940e4b1da4
context_sha256: de2f3fd3dbedac435bef9202917716305aa462137f02e3b7d06501cb2d77402f
generated_at: 2026-12-14T14:17:49.012284+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/setup/first-run.test.ts

## Purpose
Guards the promise behind `npm run setup`: a fresh clone's `.env-example`, with every placeholder that `fillableKeys` knows about filled in, must boot. That is, `assertModuleConfig` must not throw under `NODE_ENV=development`. The `NODE_METRICS_TOKEN` variable has `minLength: 0` (it may stay unset), so the test must not treat it as missing.

## Key elements
- `everyRequiredKey()`: collects the names of all config fields that have a `presence` rule, across `allConfigSlices(enabledModules)` (the enabled modules plus the app tier), whether or not they have a placeholder.
- `withoutEnvironmentInThisFile(everyRequiredKey())`: called at module level to clear those variables from the environment for this file, so only values from the filled example can satisfy the config check.
- The single test, `boots clean under NODE_ENV=development`:
  1. Reads the repo-root `.env-example`.
  2. Runs it through `fillPlaceholders(example, fillableKeys())`.
  3. Parses the filled content with `dotenv`.
  4. Applies the result plus `NODE_ENV: 'development'` via `withEnvironmentOverrides`.
  5. Expects `assertModuleConfig(enabledModules, APP_CONFIG_SLICES)` not to throw.

## Relationships
- `scripts/setup/environment-file.ts`: provides `fillPlaceholders`, the function that fills the example file.
- `scripts/setup/required-keys.ts`: provides `fillableKeys`, the list of keys whose placeholders get filled.
- `src/kernel/module-config.ts`: provides `assertModuleConfig`, the validation under test.
- `src/app/config.ts`: provides `APP_CONFIG_SLICES` and `allConfigSlices`, the app-tier config slices.
- `src/modules.ts`: provides `enabledModules`, the modules whose config is validated.
- `tests/support/environment.ts`: provides `withEnvironmentOverrides` and `withoutEnvironmentInThisFile`, the environment isolation helpers.
- `tests/unit/scripts/ops/reencrypt.test.ts`: a related test file in the graph. Nothing in this file's content shows a direct interaction.

## Notes
- The test is only as strict as `fillableKeys()`. A required key that is neither filled by setup nor present in `.env-example` makes the boot check fail.
- Because `everyRequiredKey()` is computed from the live config slices, newly added required variables are cleared automatically and need no edit here.
- The `.env-example` path is resolved relative to `__dirname`, four directories up from this file.
- The `withEnvironmentOverrides` callback is synchronous. It returns `Promise.resolve()` only to satisfy the helper's async signature.
