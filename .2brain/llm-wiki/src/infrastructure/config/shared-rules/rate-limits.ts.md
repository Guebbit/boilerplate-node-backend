---
source: src/infrastructure/config/shared-rules/rate-limits.ts
generated_at: 2026-12-29T06:05:08.455415+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/rate-limits.ts

## Purpose
Defines the zod schemas for the *data* of rate-limit budgets, as written in `shared/rules/rate-limits.yaml` (the kernel's budgets) and in each module's `module.yaml` `rateLimits:` block. It covers only the fields a twin backend must copy. How a caller is bucketed (`keyGenerator`), what counts as a success and what is skipped stay in code. `RateLimitBudget` (`@types`) combines this data with that code.

## Key elements
- `rateLimitBudgetDataSchema` (internal, not exported): a strict object describing one budget:
  - `name`: non-empty row label for the generated table in `docs/understand/security.md`.
  - `namespace`: Redis/memory key prefix, lowercase kebab-case (`^[a-z][a-z0-9]*(-[a-z0-9]+)*$`).
  - `environmentVariable`: must match `^NODE_[A-Z0-9_]+$`. It overrides `defaultMax`.
  - `defaultMax`: positive integer, used when the environment variable is unset.
  - `windowMs`: a positive integer in milliseconds, or the literal `'shared'` for `NODE_RATE_LIMIT_WINDOW_MS`.
  - `bounds`: non-empty one-line description of what the budget bounds and why.
  - `audited`: whether a refusal emits an audit event. `true` stores every refusal, `'first'` stores the first refusal of a key per window and logs the rest. The schema also accepts `false` (any boolean), but the file does not describe what it means.
- `camelCaseOf` (internal): converts a kebab-case namespace to camelCase, e.g. `credentials-identity` becomes `credentialsIdentity`.
- `rateLimitsBlockSchema` (exported): a record of budgets. A refinement requires each record key to equal the camelCase of its budget's `namespace`.
- `rateLimitsSchema` (exported): a strict object `{ rateLimits: rateLimitsBlockSchema }`, the shape of `shared/rules/rate-limits.yaml`.

## Relationships
- `registry.ts` in the same directory is a graph neighbor of this file.
- `scripts/contracts/generate-shared-rule-schemas.ts` and `scripts/docs/module-descriptor.ts` are also graph neighbors.
- `tests/unit/infrastructure/config/rate-limits-schema.test.ts` covers these schemas.
- The header comment says the shared-rules files use relative imports only, with the rationale in `load.ts` in the same directory.

## Notes
- Both the budget object and the top-level object are strict, so an unknown key is rejected. The doc comment says an extra key is either a typo or a behaviour that belongs in code.
- Budget keys must be the camelCase of the namespace. A mismatch fails validation with the message "a budget is keyed by its namespace in camelCase".
- The `refine` call passes `message`, which carries an `eslint-disable` for `@typescript-eslint/no-deprecated`. The comment says zod 4 still accepts `message` and that moving every refine to `error` is a separate sweep.
