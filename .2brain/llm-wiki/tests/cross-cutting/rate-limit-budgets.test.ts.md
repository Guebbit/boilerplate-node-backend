---
source: tests/cross-cutting/rate-limit-budgets.test.ts
source_sha256: f102a2d53d28699cfcb08328c196543fa4b7ed177a32437e657d36e28d9f706a
context_sha256: 8cd147c5c9c73b3633a7fd5b10fd25d19d268019ae476361ddf4f2e6ed85a5fc
generated_at: 2026-12-14T08:31:53.683578+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/rate-limit-budgets.test.ts

## Purpose
A cross-cutting Jest test that checks every rate-limit budget in the app (module-owned and infrastructure-owned) is consistent as a set. It catches collisions that would otherwise be silent: two budgets sharing an env var, a name, or a Redis key namespace, or the same budget declared in both a module and infrastructure.

## Key elements
- `moduleBudgets`: flattens `rateLimits` (defaulting to `[]`) from every module in `enabledModules`. Each budget is tagged with `owner`, the module's `name`.
- `allBudgets`: `moduleBudgets` followed by `INFRASTRUCTURE_RATE_LIMITS`, with infrastructure entries tagged `owner: 'infrastructure'`.
- `duplicatesOf(field)`: counts values of `name`, `namespace` or `environmentVariable` across `allBudgets`. It returns the values that appear more than once, so an empty array means no duplicates.
- Test suite `rate-limit budgets, as a set`, with four tests:
  - unique `name`
  - unique `environmentVariable`
  - unique `namespace`, which is the Redis key prefix, so a collision would mean two budgets share one bucket
  - no module budget reuses an `environmentVariable` that `INFRASTRUCTURE_RATE_LIMITS` already declares

## Relationships
- `src/modules.ts`: provides `enabledModules`, whose `rateLimits` and `name` are read to build the module budget list.
- `src/infrastructure/http/middlewares/rate-limit.ts`: provides `INFRASTRUCTURE_RATE_LIMITS`, the infrastructure-owned budgets. It is imported through the `@infrastructure` alias.
- `src/types/rate-limit-budget.ts`: defines `RateLimitBudget`. The test imports it as a type via `@types`, which resolves through `src/types/index.ts`.

## Notes
- The module-versus-infrastructure ownership check compares only `environmentVariable`, not `name` or `namespace`. The set-wide uniqueness tests do cover those fields across both sources.
- Only modules in `enabledModules` are checked. Budgets from modules that are not enabled are not covered.
- A failing test prints the duplicated values, or the redeclared budget objects for the ownership test. The `owner` tag does not appear in `duplicatesOf` output.
