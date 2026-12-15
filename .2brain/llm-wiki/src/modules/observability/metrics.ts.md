---
source: src/modules/observability/metrics.ts
source_sha256: 045423bb6ec9686327dda2176546a9783ee7b762a61b80f7ec4b8d5fa4b1e0c9
context_sha256: ee6b6f03ba2c6c0aadafe49781845ace0ffd3e2387b7b855424fae3ea9af9005
generated_at: 2026-12-14T12:09:27.119541+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/metrics.ts

## Purpose
Defines the `dependency_up` Prometheus gauge, which reports whether each backing service (`database`, `cache`, `queue`) is serving. It exists to feed the `DependencyUnavailable` alert. When Mongo is down, the job and outbox gauges stop reporting, so rules that read them go blind. Nothing else signals that a dependency died.

## Key elements
- `_dependencyUp`: a `prom-client` `Gauge` named `dependency_up` with a single label, `dependency`. It is registered on `metricsRegistry` and is not exported.
  - Its `collect()` hook runs at scrape time. It calls `this.reset()`, then iterates `Object.entries(dependencyHealth())`.
  - A status of `ready` sets 1. Any other status except `disabled` sets 0, which includes `connecting`.
  - A `disabled` dependency is skipped, so its series is absent. This covers Redis or RabbitMQ not being configured, and it is treated as a supported deployment rather than a fault.

## Relationships
- `src/infrastructure/observability/metrics-registry.ts`: supplies `metricsRegistry`, the registry the gauge registers on.
- `src/modules/observability/services/dependency-health.ts`: supplies `dependencyHealth()`, the in-memory status map read on every scrape. Per the file's docs, it is the same read that `GET /observability/health` folds.
- `src/modules/observability/module.ts` and `src/modules/observability/tests/unit/dependency-up.test.ts` are graph neighbors. Neither is referenced in this file's content.

## Notes
- The gauge has no I/O cost and still answers when a dependency is unreachable, because `dependencyHealth` is a memory read.
- `connecting` reports 0. The alert rule's `for` clause is meant to absorb a normal startup.
- `reset()` runs before each collection, so series for dependencies that have become `disabled` or have disappeared from the health map do not persist.
- The module is loaded for its side effect, the gauge registration, and exports nothing.
- Alert rules are documented in `docs/modules/observability.md#alert-rules`.
