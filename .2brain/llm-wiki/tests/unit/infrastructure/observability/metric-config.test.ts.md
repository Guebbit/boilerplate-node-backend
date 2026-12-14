---
source: tests/unit/infrastructure/observability/metric-config.test.ts
source_sha256: cb1f52efd0fd82841f83fcd15e5c7dabc5858361eb964e7ba90cf9c2e9c1bef0
context_sha256: bf2cbd8e5ac1ad6c67964144e570242348ece5196738518073256641534d4e93
generated_at: 2026-12-14T09:11:17.596586+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/metric-config.test.ts

## Purpose
Unit tests for the helper functions in `src/infrastructure/observability/metric-config.ts`. These helpers turn declarative metric data into prom-client constructor options. The tests check that the output shares no readonly arrays with the input and carries no fields prom-client doesn't know.

## Key elements
- **`counterConfig` test**: given a counter definition that also has `kind: 'counter'` (declared `as const`), the result contains only `name`, `help` and `labelNames`. `kind` is dropped.
- **`gaugeConfig` test**: a gauge with no labels yields `{ name, help }` with no `labelNames` key.
- **`histogramConfig` test**: `buckets` in the result equals the input values (`[1, 2]`) but is a different array reference (`not.toBe`), so the caller gets its own mutable copy of the readonly input.

## Relationships
- Imports `counterConfig`, `gaugeConfig` and `histogramConfig` from `src/infrastructure/observability/metric-config.ts`, and tests only those three.
- It does not import prom-client. It checks the shape of the returned config objects, not real metric instances.

## Notes
- The `toEqual` assertions treat an absent `labelNames` key the same as `undefined`. The gauge test therefore can't tell a missing key from an explicit `undefined`.
- Copy-independence is checked only for histogram `buckets`. The counter test checks the values of `labelNames`, not that the array is a new reference.
