---
source: tests/unit/kernel/module-config.test.ts
source_sha256: 6be91edf6439c6452b08df5df05976387553f0a6937c3644084a7c42ddcd92db
context_sha256: 7aa4a81116ef5dab59cf954682bd8c31a51c79cb504221b1fad97449efe7249e
generated_at: 2026-12-14T14:00:55.528748+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/module-config.test.ts

## Purpose
Unit tests for `assertModuleConfig`, the boot gate that refuses to start a misconfigured deployment. The file covers the *collecting* side: what each module and the app tier contribute, and that a single refusal names every problem. The wording and grouping of the message belong to `assertConfigIn` (tested in `tests/unit/infrastructure/config/define.test.ts`). Config owned by the app rather than a module (`NODE_URL`, SMTP, provider selectors) is tested against `APP_CONFIG_SLICES` in `tests/unit/app/config.test.ts`.

## Key elements
- `withoutEnvironmentInThisFile([...])` — isolates `NODE_ENV`, `SECRET`, `SECRET_TWO`, `CALLER_OWNED` and `BUDGET_MAX` for this file.
- `configure()` — sets `NODE_ENV=development`, so presence and cross-field rules are active.
- `moduleRequiring(name, variable, minLength)` — builds an `AppModule` with one `secret` slice that uses the placeholder `change-me`.
- `failing(name, message)` — builds an `AppModule` whose slice has an empty shape and a `check` that returns one message.
- **`module-declared slices`** tests:
  - A variable still set to the placeholder is named in the error.
  - All offenders are reported at once, not just the first.
  - A comma-separated ring is checked member by member. A placeholder member is refused, and a ring where every member passes is accepted.
  - A trailing comma is tolerated, but a value of only commas (`,,`) is refused.
  - A `minLength` of 0 variable may be unset, but it may not equal the placeholder.
- **`the environment that skips the presence rules`** — with `NODE_ENV=test`, nothing is refused even when everything is unset.
- **`appSlices`** tests: a caller-supplied slice is folded into the same refusal as module slices. A slice `check` runs alongside the modules' checks.
- **`a module's rate-limit budgets`** tests:
  - `configSlicesOf` turns a module's `rateLimits` into a `demo-rate-limits` slice.
  - A non-whole-number `BUDGET_MAX` (`20/min`) is refused even under `NODE_ENV=test`.
  - A module with no budgets contributes no slices.

## Relationships
- Tests `assertModuleConfig` and `configSlicesOf` from `src/kernel/module-config.ts`.
- Uses `AppModule` from `src/kernel/registry.ts` to build fixture modules.
- Uses `defineConfig` (`src/infrastructure/config/define.ts`) and the `secret` and `text` field builders (`src/infrastructure/config/fields.ts`) to build slices.
- Uses the `RateLimitBudget` type from `src/types` (defined in `src/types/rate-limit-budget.ts`) for the budget fixture.
- Uses `withoutEnvironmentInThisFile` and `setEnvironment` from `tests/support/environment.ts`, imported as `@tests/environment`.

## Notes
- Every presence case must move `NODE_ENV` away from `test` first. Presence and cross-field rules short-circuit under `test`, so a case that skips this asserts nothing.
- The rate-limit integer check is the exception: it still fires under `NODE_ENV=test`.
- The kernel must never name a module or an adapter. It only collects and reports, and the app tier owns what its own variables are.
