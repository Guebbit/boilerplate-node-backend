---
source: tests/unit/infrastructure/config/rate-limits-schema.test.ts
source_sha256: 8bc2097386b0f9bad67389de386eb7226b274e8c401f686e4d5f293337a48ef7
context_sha256: ce15b12181a2af72595fc2cdd235eaae57b35f97ef6aa7fbdae081a567fd7aef
generated_at: 2026-12-14T09:03:03.753574+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/rate-limits-schema.test.ts

## Purpose
Unit tests for `rateLimitsBlockSchema`, the schema that validates the single YAML block of rate-limit budgets per module. They cover the structural rules of the data (key naming, allowed fields, value types). The actual budget values are pinned by each module's own budget tests, not here.

## Key elements
- `entry`: one valid budget entry (`name`, `namespace`, `environmentVariable`, `defaultMax`, `windowMs`, `bounds`, `audited`). Each test breaks one field at a time.
- `parsed(audited)`: helper that returns whether the schema accepts the entry with the given `audited` value.
- `describe('rateLimitsBlockSchema')` cases:
  - Accepts an entry keyed by its namespace in camelCase (`cartMerge` for `cart-merge`) and refuses any other key (`merge`).
  - Refuses unknown fields (e.g. `skip: true`), since behaviour belongs in code.
  - Refuses `defaultMax` of `0`, `-1` and `1.5`.
  - `windowMs` accepts a number of milliseconds (e.g. `900_000`) or the string `shared`, and refuses other strings (`'hourly'`).
  - `audited` accepts `true`, `false` or `'first'`, and refuses anything else (`'sometimes'`).
  - Refuses a per-budget outage policy (`onStoreError: 'pass'`): every budget counts in memory when Redis is down.

## Relationships
- Imports `rateLimitsBlockSchema` from `src/infrastructure/config/shared-rules/rate-limits.ts`, the only unit under test. It calls `safeParse` on that schema and asserts on `.success`.

## Notes
- The tests check only whether parsing succeeds, not the error messages or parsed output.
- The key-must-match-namespace rule is tested with the `cart-merge` namespace and the `cartMerge` key.
