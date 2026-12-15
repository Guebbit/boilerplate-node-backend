---
source: src/modules/observability/module.ts
source_sha256: d7f9fb871b4c57025c9f4f461b2e3fe37640d883c9e2b5cbd6ff203ddabedd1a
context_sha256: 0173dee79fdb6ceac7a5620b7df7639d15c6508f70c8471fd64f7c2dda8c49e0
generated_at: 2026-12-14T12:09:40.583350+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/module.ts

## Purpose
Manifest entry for the `observability` module, the operator-facing view of the running service: health, a metrics overview, the live SSE stream, the Prometheus scrape endpoint, and the audit trail. It wires the module's routes, config and locales into the kernel's `AppModule` registry and collects the totals other modules contribute to the overview.

## Key elements
- **Default export** (`satisfies AppModule`): the manifest.
  - `name: 'observability'`.
  - `mounts`: `router` at `/observability`.
  - `workerMounts`: `workerRouter` at `/observability`. This is the scrape endpoint again, on the worker's port, because the worker moves counters the API never does.
  - `config`: `[observabilityConfig.slice]`, which holds the scrape token's placeholder gate and the telemetry sinks.
  - `onRegistered`: the hook described below.
  - `locales`: the `locales` directory next to this file.
  - `personalData: 'none'`: the module owns no collection of its own.
- **`onRegistered(modules)`**: runs once every enabled module is known. It calls `resolveFigures(modules)` and passes the result to `setFigures`, so the overview can show totals from modules it cannot import.
- **Side-effect import `./metrics`**: registers the `dependency_up` gauge with the metrics registry at module load.

## Relationships
- `src/kernel/registry.ts`: provides the `AppModule` type and `resolveFigures`. This module is one manifest entry in that registry.
- `src/modules/observability/routes.ts`: supplies `router`, the main API mount. Every route is authenticated, but the auth style differs between routes (see that file).
- `src/modules/observability/worker-routes.ts`: supplies `workerRouter` for the worker-port mount.
- `src/modules/observability/config.ts`: supplies `observabilityConfig`, whose `slice` is registered in the manifest's `config`.
- `src/modules/observability/metrics.ts`: imported only for its registration side effect.
- `src/modules/observability/services/figures.ts`: provides `setFigures`, which stores the resolved figures.
- `src/modules/audit-logs/module.ts`: a declared dependency. `GET /observability/audit` reads the audit trail, and the audit rows belong to `audit-logs`.

## Notes
- The Prometheus registry and HTTP counters stay in `infrastructure/observability`, because every module registers onto that same registry.
- Counters from other domains are read by string off the shared registry, for example `metricsRegistry.getSingleMetric('auth_login_total')`, never by import. Renaming a counter still compiles but silently breaks the overview. `metric-names.test.ts` exists to catch this.
- Figures flow the other way: each module declares its own through `AppModule.figures`. Only whole-number totals belong there, never one that could single out a person.
- The module declares no event subscriptions and no seeds.
