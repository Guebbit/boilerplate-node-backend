---
source: tests/cross-cutting/rate-limit-budgets.test.ts
source_sha256: f102a2d53d28699cfcb08328c196543fa4b7ed177a32437e657d36e28d9f706a
context_sha256: 8cd147c5c9c73b3633a7fd5b10fd25d19d268019ae476361ddf4f2e6ed85a5fc
generated_at: 2026-12-14T12:59:49.633832+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/rate-limit-budgets.test.ts

## Purpose
A cross-cutting Jest test that checks every rate-limit budget in the app, whether module-owned or infrastructure-owned, is consistent when taken as a set. Collisions would otherwise be silent. They would leave an env var unconfigurable, make rows in the generated table indistinguishable, or send two budgets into the same Redis bucket.

## Key elements
- `moduleBudgets`: flattens `rateLimits` (defaulting to none) from every module in `enabledModules`. Each budget is tagged with `owner`, the module's `name`.
- `allBudgets`: `moduleBudgets` followed by `INFRASTRUCTURE_RATE_LIMITS`, with the latter tagged `owner: 'infrastructure'`.
- `duplicatesOf(field)`: counts values of `name`, `namespace` or `environmentVariable` across `allBudgets`. It returns the values that occur more than once.
- Test suite `rate-limit budgets, as a set` with four tests:
  - Names are unique.
  - Env vars are unique.
  - Redis namespaces are unique (the namespace is the key prefix).
  - No module budget reuses an `environmentVariable` that appears in `INFRASTRUCTURE_RATE_LIMITS`. Ownership is in one place only.

## Relationships
- `src/modules.ts`: provides `enabledModules`. Each module's optional `rateLimits` and its `name` are read.
- `src/infrastructure/http/middlewares/rate-limit.ts`: provides `INFRASTRUCTURE_RATE_LIMITS`, the infrastructure-owned budgets.
- `src/types/rate-limit-budget.ts` (imported via `@types`, which resolves to `src/types/index.ts`): provides the `RateLimitBudget` type, used here as a type-only import.

## Notes
- The ownership check compares only `environmentVariable`. It does not compare names or namespaces between modules and infrastructure. Those collisions are caught by the set-wide uniqueness tests.
- Tests assert `toEqual([])`, so a failure prints the offending duplicate values or budget objects.
- The test reads whatever `enabledModules` contains, so budgets from modules that aren't enabled are not checked.
