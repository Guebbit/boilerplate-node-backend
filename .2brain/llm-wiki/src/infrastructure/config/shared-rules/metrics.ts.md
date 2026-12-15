---
source: src/infrastructure/config/shared-rules/metrics.ts
source_sha256: 9e7f714f5f4a8c216b3b683e5a09bfa9f967236b85cb7f19f4da29182a90c53d
context_sha256: f618544957dfde5821e1c9b775cfb10e9fb92d5294521a3fb3c5e28ce31b1ede
generated_at: 2026-12-14T10:39:09.962833+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/metrics.ts

## Purpose
Defines the Zod schema for `shared/rules/metrics.yaml`, which lists every infrastructure metric (name, kind, help text, labels, buckets). Dashboards and alert rules depend on the metric names, so these are kept as data that a twin implementation can copy. Recording and `collect()` hooks stay in code.

## Key elements
- `metricsSchema` (exported): a strict object `{ metrics: Record<camelCaseKey, metric> }`. It has a refinement that fails with `two metrics share a name` if any two entries share a `name`.
- `metricDataSchema` (internal, strict): one metric's data.
  - `name`: snake_case, matching `^[a-z][a-z0-9]*(_[a-z0-9]+)*$`.
  - `kind`: `counter`, `gauge` or `histogram`.
  - `help`: a string of at least 15 characters.
  - `labelNames`: optional, non-empty array of lowercase label names.
  - `buckets`: optional, non-empty array of positive numbers.
- `metricsBlockSchema` (internal): a record whose keys must be camelCase (`^[a-z][A-Za-z0-9]*$`). The key is the name of the code's constant.

## Cross-field rules (refinements)
- A metric has `buckets` if and only if its kind is `histogram`.
- A `counter` name must end in `_total`.
- A `histogram` whose name contains `duration` must end in `_seconds`.

## Relationships
- `registry.ts` is a graph neighbor in the same `shared-rules` directory. Nothing in this file shows how it uses the schema.
- `tests/unit/infrastructure/config/ops-rules-schemas.test.ts` is a graph neighbor and tests the rules schemas. The file content does not show what it asserts.

## Notes
- Both the metric object and the top-level object use `strictObject`. An extra key is treated as a typo, or as behaviour that belongs in code.
- The module imports only `zod`. The header requires relative imports only, and points to `load.ts` in the same directory for the reason.
- The counter rule is one-directional. A gauge may carry `_total`, and the code does not forbid it.
- The refinements use `message`, which is deprecated in zod 4. Each use has an `eslint-disable` comment saying that migrating every refine to `error` is a separate sweep.
