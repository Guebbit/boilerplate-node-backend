---
source: tests/unit/infrastructure/observability/metric-config.test.ts
source_sha256: cb1f52efd0fd82841f83fcd15e5c7dabc5858361eb964e7ba90cf9c2e9c1bef0
context_sha256: bf2cbd8e5ac1ad6c67964144e570242348ece5196738518073256641534d4e93
generated_at: 2026-12-14T13:54:51.989138+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/observability/metric-config.test.ts

## Purpose
Unit tests for the metric configuration helpers in `src/infrastructure/observability/metric-config.ts`. They check that metric data definitions are turned into prom-client constructor options without sharing readonly arrays and without passing on fields prom-client doesn't know about.

## Key elements
- **Counter test**: passes a `const` counter definition (`name`, `kind`, `help`, `labelNames`) to `counterConfig`. It expects only `name`, `help` and `labelNames` back, so `kind` is dropped.
- **Gauge test**: passes `gaugeConfig` a definition with no labels. It expects the result to have no `labelNames` key.
- **Histogram test**: passes `histogramConfig` a readonly `buckets` tuple. It expects equal contents (`[1, 2]`) but a different array reference (`not.toBe`), so the config gets its own mutable copy.

## Relationships
- Imports `counterConfig`, `gaugeConfig` and `histogramConfig` from `src/infrastructure/observability/metric-config.ts`. These are the only units under test.

## Notes
- The tests use `toEqual` on the whole result. This is how they check that extra fields such as `kind` are not leaked.
- The counter and histogram tests use `as const` or readonly inputs. They cover accepting readonly data while producing mutable output.
