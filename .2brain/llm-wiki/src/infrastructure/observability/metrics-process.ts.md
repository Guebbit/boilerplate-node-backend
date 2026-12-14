---
source: src/infrastructure/observability/metrics-process.ts
source_sha256: 9d92829a85cdb22b36bda86d88f0d7535ea3ba21efcfe8d0344e1719c6bf1c1b
context_sha256: e07c13986b3d678acd613fe9c6e3d4898be9810b40d0159d492dcb03db6ac0a9
generated_at: 2026-12-14T07:58:35.430287+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-process.ts

## Purpose
Defines process-level Prometheus metrics. Currently this is a single counter for unhandled promise rejections. The application deliberately survives such rejections (see `handleUnhandledRejection`), so the counter keeps those survived failures visible. The counter registers on the shared metrics registry.

## Key elements
- `processUnhandledRejectionsTotal`: a `prom-client` `Counter` for promise rejections that no handler caught. Its config comes from `counterConfig(infrastructureMetricData.processUnhandledRejectionsTotal)`, and it is registered on `metricsRegistry`. Per the doc comment, any rate above zero is a bug: a lost error and unfinished work.

## Relationships
- `src/infrastructure/observability/metric-config.ts`: supplies `counterConfig`, which turns the generated metric data into the counter's options.
- `src/app/error-handling.ts`: the module doc names `handleUnhandledRejection` as the place where rejections are survived. This file doesn't import it, so the increment presumably happens there. That is inferred, not visible in this file.
- `src/infrastructure/observability/metrics-registry.ts`: the module doc points to it for the shared registry, and `metricsRegistry` is imported from it.
- `tests/unit/app/error-handling.test.ts`: a related test file. This file doesn't show how it uses the counter.

## Notes
- The metric's name, help text and labels live in the generated metric data (`infrastructureMetricData`, imported from `metrics.generated`), not in this file.
- The file only declares the counter and has no logic. It has to be incremented from elsewhere.
- It mixes a relative import (`./metrics-registry`) with `@infrastructure/...` alias imports.
