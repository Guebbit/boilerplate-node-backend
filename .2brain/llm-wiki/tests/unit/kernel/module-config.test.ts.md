---
source: tests/unit/kernel/module-config.test.ts
source_sha256: 6be91edf6439c6452b08df5df05976387553f0a6937c3644084a7c42ddcd92db
context_sha256: 7aa4a81116ef5dab59cf954682bd8c31a51c79cb504221b1fad97449efe7249e
generated_at: 2026-12-14T09:16:32.486449+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/module-config.test.ts

## Purpose
Unit tests for `assertModuleConfig`, the boot gate that refuses to start a misconfigured deployment. The file covers the *collecting* side: what each module and the app tier contribute, and that a single refusal names every problem. Message wording and grouping belong to `assertConfigIn` and are tested in `tests/unit/infrastructure/config/define.test.ts`. App-owned variables (`NODE_URL`, SMTP, provider selectors) are tested against `APP_CONFIG_SLICES` in `tests/unit/app/config.test.ts`.

## Key elements
- `configure()` — sets `NODE_ENV=development`. Presence and cross-field rules short-circuit under `NODE_ENV=test`, so every presence case calls it first.
- `moduleRequiring(name, variable, minLength)` — builds an `AppModule` whose one slice (from `defineConfig`) requires a `secret` with a `change-me` placeholder.
- `failing(name, message)` — builds an `AppModule` whose slice `check` returns a fixed message.
- `describe('module-declared slices')`:
  - Names a variable left at its placeholder.
  - Names every offender in one error (`SECRET.*SECRET_TWO`).
  - Checks a comma-separated key ring member by member, as with account/session's key ring.
  - Accepts a ring whose members all pass.
  - Treats a trailing comma as a typo, not an empty member.
  - Refuses a value that is only commas.
  - Lets a `minLength` 0 variable stay unset, but not be the placeholder.
- `describe('the environment that skips the presence rules')` — under `NODE_ENV=test`, unset values still pass.
- `describe('appSlices ...')` — a caller-supplied slice (a `text` field with `required`) is folded into the same refusal as module slices. A slice `check` runs alongside the modules' own.
- `describe('a module’s rate-limit budgets')` — uses a `RateLimitBudget` read from `BUDGET_MAX`. It checks that:
  - `configSlicesOf` turns the budgets into a `demo-rate-limits` slice.
  - A non-integer ceiling (`'20/min'`) is refused even under `NODE_ENV=test`.
  - A module with no budgets yields `[]`.

## Relationships
- `src/kernel/module-config.ts` — the code under test (`assertModuleConfig`, `configSlicesOf`).
- `src/infrastructure/config/define.ts` — `defineConfig` builds the slices used in fixtures.
- `src/infrastructure/config/fields.ts` — `secret` and `text` field builders.
- `src/kernel/registry.ts` — supplies the `AppModule` type.
- `src/types/index.ts` and `src/types/rate-limit-budget.ts` — supply the `RateLimitBudget` type, imported from `@types`.
- `tests/support/environment.ts` — imported as `@tests/environment`. Provides `withoutEnvironmentInThisFile` and `setEnvironment`.

## Notes
- `withoutEnvironmentInThisFile` is given `NODE_ENV`, `SECRET`, `SECRET_TWO`, `CALLER_OWNED` and `BUDGET_MAX`. Any new variable a test sets should be added to that list.
- The kernel must not name modules or adapters, so the fixtures use made-up modules (`demo`, `caller`, `plain`).
- Some multi-offender assertions accept either order in the regex (`A.*B|B.*A`). Others, such as `SECRET.*SECRET_TWO`, assume a fixed order.
- The rate-limit tests do not call `configure()`. The non-integer ceiling check is expected to fire even under `NODE_ENV=test`.
