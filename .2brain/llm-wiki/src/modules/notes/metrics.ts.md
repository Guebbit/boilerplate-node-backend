---
source: src/modules/notes/metrics.ts
source_sha256: e6b489ac51836f015cc0039d780adb9d86e604c919aab88df3ff0e502cfeaa97
context_sha256: fdefa09f97df5a2e6f3b8cc3a76b92ac0649e3316cfd173d1cb67064e03e2a33
generated_at: 2026-12-14T08:14:02.887063+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/notes/metrics.ts

## Purpose
Declares the Prometheus counters owned by the notes module and registers them on the shared metrics registry. Currently it holds a single counter that tracks how many notes have been created, which is used as a signal of whether the module is being used at all.

## Key elements
- `noteCreatedTotal`: a `prom-client` `Counter` named `note_created_total` (help text: "Total notes created."). It is registered on `metricsRegistry` only, not on prom-client's default registry. It follows the `<domain>_<subject>_total` naming convention for counters.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts`: provides `metricsRegistry`, which the counter is registered on through the `registers` option.
- `src/modules/notes/services/crud.ts`: the module header says the counter's `.inc()` call is made by the notes code. `crud.ts` is the related file in the graph, so it presumably makes that call when a note is created, but the call itself is not visible in this file.

## Notes
- The header describes this file as a per-module template: if a module counts nothing, delete the file and also remove the corresponding `.inc()` call.
- The header points to `docs/understand/observability-layer.md#the-layer-in-one-table` for more on the observability layer.
