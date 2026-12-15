---
source: src/infrastructure/observability/metrics-process.ts
source_sha256: 9d92829a85cdb22b36bda86d88f0d7535ea3ba21efcfe8d0344e1719c6bf1c1b
context_sha256: e07c13986b3d678acd613fe9c6e3d4898be9810b40d0159d492dcb03db6ac0a9
generated_at: 2026-12-14T10:49:53.374741+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/observability/metrics-process.ts

## Purpose
Defines process-level Prometheus metrics. It currently holds a single counter for unhandled promise rejections. The rejection is deliberately survived (per `handleUnhandledRejection`), so without a counter the failure would go unnoticed. The counter registers against the shared metrics registry.

## Key elements
- `processUnhandledRejectionsTotal` — a `prom-client` `Counter` for promise rejections that no handler caught. Its config comes from `counterConfig(infrastructureMetricData.processUnhandledRejectionsTotal)`, and it registers on `metricsRegistry`. The doc comment says any rate above zero is a bug, because it means a lost error and unfinished work.

## Relationships
- `metrics-registry.ts` — supplies `metricsRegistry`, the only registry the counter is registered on.
- `metric-config.ts` — supplies `counterConfig`, which turns the generated metric data into the `Counter` options. It is imported through the `@infrastructure` alias.
- `src/app/error-handling.ts` — the module doc names `handleUnhandledRejection` as the code that survives rejections on purpose. That is the context this counter exists for. It is presumably where the counter is incremented, but that isn't visible in this file.
- `tests/unit/app/error-handling.test.ts` — related through the graph. This file doesn't show how it uses the counter.

## Notes
- The metric's name and help text are not defined here. They come from `infrastructureMetricData`, imported from the generated `metrics.generated` module, so changes belong in the metric definitions that produce it.
- The file mixes a relative import (`./metrics-registry`) with `@infrastructure/...` alias imports.
- Further background is in `docs/understand/observability-layer.md#the-layer-in-one-table`.
