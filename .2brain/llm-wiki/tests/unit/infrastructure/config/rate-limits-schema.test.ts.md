---
source: tests/unit/infrastructure/config/rate-limits-schema.test.ts
source_sha256: 8bc2097386b0f9bad67389de386eb7226b274e8c401f686e4d5f293337a48ef7
context_sha256: fe23dfda47aa8c15f67df24011b23c762c78482206a1cfbdfe73102f2a95bbbd
generated_at: 2026-12-14T13:45:24.970539+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/rate-limits-schema.test.ts

## Purpose
Unit tests for `rateLimitsBlockSchema`, the schema that validates the single YAML rate-limit block each module declares. It checks the structural rules of that data: key naming, allowed fields, and value types. The actual values are pinned by each module's own budget tests, not here.

## Key elements
- `entry`: a valid baseline budget entry (`Checkouts`, namespace `cart-merge`, env var `NODE_CART_MERGE_RATE_LIMIT_MAX`, `defaultMax: 10`, `windowMs: 'shared'`, `audited: true`). Each test breaks one field of it.
- `parsed(audited)`: helper that returns whether the schema accepts the entry with the given `audited` value.
- `describe('rateLimitsBlockSchema')` cases:
  - Accepts an entry keyed by its namespace in camelCase (`cartMerge`) and rejects other keys (`merge`).
  - Rejects unknown fields (e.g. `skip: true`), because behaviour belongs in code.
  - Rejects `defaultMax` of `0`, `-1` and `1.5` (via `it.each`).
  - `windowMs` takes a number of milliseconds (e.g. `900_000`) or `'shared'`. It rejects other strings such as `'hourly'`.
  - `audited` takes `true`, `false` or `'first'`. It rejects `'sometimes'`.
  - Rejects a per-budget `onStoreError` field, since every budget counts in memory when Redis is down.

## Relationships
- Imports `rateLimitsBlockSchema` from `src/infrastructure/config/shared-rules/rate-limits.ts`, the only code under test.
- `tests/support/webhook-receiver.ts` is a graph neighbor, but this file doesn't use it.

## Notes
- All tests are pure `safeParse(...).success` checks. They assert accept or reject and don't inspect error messages.
- The camelCase key rule appears to be derived from the entry's `namespace` (`cart-merge` → `cartMerge`).
