---
source: src/infrastructure/config/shared-rules/rate-limits.ts
source_sha256: 45ce429d4234ada9b278e11b38965fb56c89a775b9aa3bf534cbdc7f4b2456d6
context_sha256: 620d721ba20b47c1ff4c844e133d45466c1c3804896f6362b6d00fa3a2e22445
generated_at: 2026-12-14T10:39:24.598931+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/rate-limits.ts

## Purpose
Defines the zod schema for the *data* of rate-limit budgets, as written in `shared/rules/rate-limits.yaml` (the kernel's budgets) and in each module's `module.yaml` `rateLimits:` block. It covers only the fields a twin backend must copy. Bucketing (`keyGenerator`), what counts as a success, and what is skipped stay in code. `RateLimitBudget` (`@types`) combines this data with that code.

## Key elements
- `rateLimitBudgetDataSchema` (not exported): a strict object, so an extra key is rejected as a typo or as behaviour that belongs in code. Fields:
  - `name`: non-empty row label for the generated table in `docs/understand/security.md`.
  - `namespace`: Redis/memory key prefix, lowercase kebab-case (`^[a-z][a-z0-9]*(-[a-z0-9]+)*$`).
  - `environmentVariable`: must match `^NODE_[A-Z0-9_]+$`. It overrides `defaultMax`.
  - `defaultMax`: positive integer, used when the environment variable is unset.
  - `windowMs`: positive integer milliseconds, or the literal `'shared'` for `NODE_RATE_LIMIT_WINDOW_MS`.
  - `bounds`: non-empty one-line description of what the budget bounds and why.
  - `audited`: `true` stores every refusal as an audit event. `'first'` stores the first per key per window and logs the rest. The schema accepts a boolean or `'first'`.
- `camelCaseOf` (not exported): converts a namespace to camelCase, e.g. `credentials-identity` becomes `credentialsIdentity`.
- `rateLimitsBlockSchema` (exported): a record of budgets keyed by string. A refinement requires each key to equal `camelCaseOf(budget.namespace)`.
- `rateLimitsSchema` (exported): strict object `{ rateLimits: rateLimitsBlockSchema }`, the shape of `shared/rules/rate-limits.yaml`.

## Relationships
- `src/infrastructure/config/shared-rules/registry.ts`: sits in the same `shared-rules` directory as this schema. It is the likely place where the schemas are collected; that is not visible from this file.
- `scripts/contracts/generate-shared-rule-schemas.ts`: a build script related to this file in the dependency graph. It is the likely consumer for generating shared-rule schemas.
- `scripts/docs/module-descriptor.ts`: a docs script related in the graph, likely tied to module descriptors that include the `rateLimits:` block.
- `scenarios/rate-limits.ts`: related in the graph as the scenario counterpart for the same rate-limit budgets.
- `tests/unit/infrastructure/config/rate-limits-schema.test.ts`: the unit test for these schemas.

## Notes
- Imports must be relative only (see `src/infrastructure/config/shared-rules/load.ts`).
- Both object schemas are strict, so unknown keys fail validation.
- The camelCase-key rule means a budget's record key and its `namespace` must agree.
- The `eslint-disable` on `message` exists because zod 4 still accepts `message` in `refine`. Moving every refine to `error` is left as a separate sweep.
