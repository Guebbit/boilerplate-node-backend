---
source: src/modules/notes/metrics.ts
source_sha256: e6b489ac51836f015cc0039d780adb9d86e604c919aab88df3ff0e502cfeaa97
context_sha256: fdefa09f97df5a2e6f3b8cc3a76b92ac0649e3316cfd173d1cb67064e03e2a33
generated_at: 2026-12-14T11:59:54.347879+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/metrics.ts

## Purpose
Declares the Prometheus counters owned by the notes module and registers them on the shared metrics registry. At the moment it holds one counter, which tracks how many notes have been created. The file header describes this as the number that shows whether anyone is using the module.

## Key elements
- `noteCreatedTotal`: a `prom-client` `Counter` exported for use elsewhere.
  - Metric name: `note_created_total`.
  - Help text: "Total notes created."
  - It is registered only on `metricsRegistry`, through `registers: [metricsRegistry]`.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts`: this file imports `metricsRegistry` from it and registers the counter there, so the metric is exposed through the shared registry.
- `src/modules/notes/services/crud.ts`: the header mentions an `.inc()` call to drop if the module counts nothing. This is presumably where `noteCreatedTotal` is incremented, but this file doesn't show that.

## Notes
- Counter names follow the `<domain>_<subject>_total` convention, as the inline comment says.
- The header says to delete the file if the module counts nothing, and to remove the matching `.inc()` call too.
- The header points to `docs/understand/observability-layer.md#the-layer-in-one-table` for background.
