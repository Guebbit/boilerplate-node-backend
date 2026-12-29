---
source: src/infrastructure/config/shared-rules/rate-limits.ts
source_sha256: 45ce429d4234ada9b278e11b38965fb56c89a775b9aa3bf534cbdc7f4b2456d6
context_sha256: ea62945641857c5b6f346982c411352892afad3918fb0f64e6bca1919c29e240
generated_at: 2026-12-29T05:36:24.125790+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/rate-limits.ts

## Purpose
Defines the zod schema for the *data* of rate-limit budgets, as written in `shared/rules/rate-limits.yaml` (the kernel's budgets) and in each module's `module.yaml` `rateLimits:` block. It covers only the fields a twin backend must copy. Bucketing (`keyGenerator`), what counts as a success and what is skipped stay in code. `RateLimitBudget` (`@types`) combines this data with that code.

## Key elements
- `rateLimitBudgetDataSchema` (module-private): a strict object for one budget. An extra key is rejected, since it is either a typo or behaviour that belongs in code. Fields:
  - `name`: non-empty row label for the generated table in `docs/understand/security.md`.
  - `namespace`: Redis/memory key prefix, kebab-case (`^[a-z][a-z0-9]*(-[a-z0-9]+)*$`).
  - `environmentVariable`: must match `^NODE_[A-Z0-9_]+$`. It overrides `defaultMax`.
  - `defaultMax`: positive integer, used when the env var is unset.
  - `windowMs`: either the literal `'shared'` (meaning `NODE_RATE_LIMIT_WINDOW_MS`) or a positive integer in milliseconds.
  - `bounds`: non-empty one-line description of what the budget bounds and why.
  - `audited`: a boolean or `'first'`. `true` stores every refusal. `'first'` stores the first per key per window and logs the rest.
- `camelCaseOf` (module-private): converts a namespace to camelCase, e.g. `credentials-identity` becomes `credentialsIdentity`.
- `rateLimitsBlockSchema` (exported): a record of budgets, with a refinement requiring each record key to equal `camelCaseOf(budget.namespace)`.
- `rateLimitsSchema` (exported): a strict object `{ rateLimits: rateLimitsBlockSchema }`, the shape of `shared/rules/rate-limits.yaml`.

## Relationships
- `registry.ts` in the same directory, `scripts/contracts/generate-shared-rule-schemas.ts` and `scripts/docs/module-descriptor.ts` are listed as graph neighbors. The file itself shows no imports from them, only `zod`. It follows the relative-imports-only convention described for `load.ts`.
- `tests/unit/infrastructure/config/rate-limits-schema.test.ts` is the unit test for these schemas.

## Notes
- Imports must stay relative, because `load.ts` loads it that way.
- The camelCase key rule is enforced by `.refine`, not by the type system. The refine uses the deprecated `message` option, with an eslint-disable comment explaining that zod 4 still accepts it.
