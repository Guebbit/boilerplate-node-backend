---
source: src/infrastructure/config/shared-rules/rate-limits.ts
source_sha256: 45ce429d4234ada9b278e11b38965fb56c89a775b9aa3bf534cbdc7f4b2456d6
context_sha256: 620d721ba20b47c1ff4c844e133d45466c1c3804896f6362b6d00fa3a2e22445
generated_at: 2026-12-14T07:48:30.431340+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/rate-limits.ts

## Purpose
Defines the zod schema for the data of a rate-limit budget, as written in `shared/rules/rate-limits.yaml` (the kernel's budgets) and in each module's `rateLimits:` block. It covers only the fields a twin backend must copy; how a caller is bucketed (`keyGenerator`), what counts as a success, and what is skipped stay in code. `RateLimitBudget` (from `@types`) is this data plus that code.

## Key elements
- `rateLimitBudgetDataSchema` (module-private): a strict object for one budget, with these fields:
  - `name`: non-empty row label for a generated table.
  - `namespace`: Redis/memory key prefix, kebab-case (`/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/`).
  - `environmentVariable`: must match `NODE_[A-Z0-9_]+`. It overrides `defaultMax`.
  - `defaultMax`: positive integer, used when the environment variable is unset.
  - `windowMs`: either the literal `'shared'` (meaning `NODE_RATE_LIMIT_WINDOW_MS`) or a positive integer number of milliseconds.
  - `bounds`: non-empty one-line description of what the budget limits and why.
  - `audited`: a boolean or `'first'`. `true` stores every refusal; `'first'` stores the first refusal per key per window and logs the rest.
- `camelCaseOf` (module-private): converts a namespace to camelCase, e.g. `credentials-identity` becomes `credentialsIdentity`.
- `rateLimitsBlockSchema` (exported): a record of budgets. A refinement requires each key to equal the camelCase of its budget's `namespace`.
- `rateLimitsSchema` (exported): a strict object `{ rateLimits: rateLimitsBlockSchema }`, the shape of `shared/rules/rate-limits.yaml`.

## Relationships
- `registry.ts` (same folder) is a sibling in the shared-rules config area.
- `scripts/contracts/generate-shared-rule-schemas.ts` and `scripts/docs/module-descriptor.ts` are linked to this file in the dependency graph.
- `scenarios/rate-limits.ts` is linked to this file in the dependency graph.
- `tests/unit/infrastructure/config/rate-limits-schema.test.ts` tests the schemas.

## Notes
- Both objects are strict, so an unknown key is rejected. The source comment says an extra key is either a typo or a behaviour that belongs in code.
- Only relative imports are allowed in this file, per its header comment.
- The refine uses the deprecated `message` option, with an eslint-disable comment. The comment says zod 4 still accepts it and that moving every refine to `error` is a separate sweep.
