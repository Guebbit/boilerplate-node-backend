---
source: src/infrastructure/config/shared-rules/metrics.ts
source_sha256: 9e7f714f5f4a8c216b3b683e5a09bfa9f967236b85cb7f19f4da29182a90c53d
context_sha256: f618544957dfde5821e1c9b775cfb10e9fb92d5294521a3fb3c5e28ce31b1ede
generated_at: 2026-12-14T07:48:17.266319+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/metrics.ts

## Purpose
Defines the zod schema for `shared/rules/metrics.yaml`, which lists every infrastructure metric (name, kind, help text, labels, buckets). Metric names are consumed by dashboards and alert rules, so they are kept as data that a twin implementation can copy. Recording and `collect()` hooks stay in code.

## Key elements
- `metricsSchema` (exported): a strict object `{ metrics: Record<string, metric> }`. It adds a refinement that no two metrics share a `name`.
- `metricDataSchema` (internal, strict): one metric's data.
  - `name`: snake_case, matching `/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/`.
  - `kind`: `'counter' | 'gauge' | 'histogram'`.
  - `help`: a string of at least 15 characters.
  - `labelNames`: optional, a non-empty array of lowercase label names.
  - `buckets`: optional, a non-empty array of positive numbers.
- `metricsBlockSchema` (internal): a record keyed by the camelCase name of the code's constant (`/^[a-z][A-Za-z0-9]*$/`), with `metricDataSchema` values.

## Cross-field rules
- `buckets` must be present exactly when `kind` is `histogram`.
- A counter's name must end in `_total`. Gauges are not restricted either way.
- A histogram whose name contains `duration` must end in `_seconds`.

## Relationships
- `tests/unit/infrastructure/config/ops-rules-schemas.test.ts` is the unit test that covers the rule schemas.
- `registry.ts` is a sibling in `shared-rules/`. This file does not import it, and no interaction is visible from this file alone.
- The only import is `zod`.

## Notes
- Strict objects reject unknown keys. An extra key is treated as a typo or as behaviour that belongs in code.
- Every `.refine` uses `message` with an `eslint-disable` for the deprecated-API rule. The comments say zod 4 still accepts `message` and that moving all refines to `error` is a separate sweep.
- Bucket ascending order is documented in the comment, but the schema does not enforce it. It only checks that each value is positive.
