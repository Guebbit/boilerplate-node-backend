---
source: tests/support/rate-limit-budgets.ts
source_sha256: ab589cbb8004635f2d0608e316538a267940d375038379c7e4961692b7f59a3a
context_sha256: 5707aa773058d16a7a193ebc08e5fd137f0c79946d97b26280c26f35ca650661
generated_at: 2026-12-14T13:29:21.829050+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/rate-limit-budgets.ts

## Purpose
A small test helper for looking up one of a module's declared `RateLimitBudget`s by its `namespace`. It exists for unit suites that assert the relationship between two budgets' numbers (such as the account, tasks and payments `rate-limits` tests), so a missing budget fails loudly instead of yielding `undefined`.

## Key elements
- `budgetIn(budgets, namespace)`: takes a `readonly RateLimitBudget[]` and a namespace string. It returns the first budget whose `namespace` matches. If none matches, it throws `Error('No rate-limit budget named "<namespace>"')`.

## Relationships
- Imports the `RateLimitBudget` type from `@types`. The graph neighbors `src/types/index.ts` and `src/types/rate-limit-budget.ts` correspond to that type and its re-export.
- Used by `src/modules/account/tests/unit/rate-limits.test.ts`. The file's doc comment says the tasks and payments modules have equivalent test suites that use it the same way.

## Notes
- The import is type-only, so the helper has no runtime dependencies.
- If several budgets share a namespace, `budgetIn` returns only the first one.
