---
source: src/modules/observability/module.ts
source_sha256: d7f9fb871b4c57025c9f4f461b2e3fe37640d883c9e2b5cbd6ff203ddabedd1a
context_sha256: 18dd4ad8d38037600b888a2d3c29b9804b99f1f55cbd0ef179d1f327d6f39c7f
generated_at: 2026-12-29T06:31:40.373646+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/module.ts

## Purpose
Manifest entry for the `observability` module, the operator-facing view of the running service. It covers health, a metrics overview, the live SSE stream, the Prometheus scrape endpoint, and the audit trail. It wires together the module's routes, config and locales. It also collects the totals other modules contribute to the overview.

## Key elements
- **default export** is the `AppModule` manifest (checked with `satisfies AppModule`):
  - `name: 'observability'`
  - `mounts`: the API `router` at `/observability`.
  - `workerMounts`: the `workerRouter` at `/observability`. This is the scrape endpoint on the worker's port, because the worker moves counters the API doesn't.
  - `config`: `[observabilityConfig.slice]`, which holds the scrape token's placeholder gate and the telemetry sinks.
  - `onRegistered`: the hook described below.
  - `locales`: the `locales` directory next to the file.
  - `personalData: 'none'`: the module owns no collection of its own.
- **`onRegistered(modules)`** runs once every enabled module is known. It calls `resolveFigures(modules)` and passes the result to `setFigures`. This is how the overview gets totals from modules it can't import.
- A side-effect import of `./metrics` registers the `dependency_up` gauge at module load.

## Relationships
- `src/kernel/registry.ts`: supplies the `AppModule` type and `resolveFigures`. Each module declares its own `figures`, and this module aggregates them.
- `./routes` and `./worker-routes`: provide the API and worker routers that are mounted.
- `./config`: provides `observabilityConfig`, whose `slice` is registered.
- `./services/figures`: `setFigures` stores the resolved totals for the overview.
- `./metrics`: imported for its side effect only.
- `src/modules/audit-logs/module.ts`: a declared dependency, because `GET /observability/audit` reads from it. The audit rows belong to `audit-logs`.
- `openapi.yaml` is a neighbor in the graph, but this file does not reference it.

## Notes
- The Prometheus registry and HTTP counters stay in `infrastructure/observability`, since every module registers onto that shared registry.
- Other domains' counters are read by string name off the shared registry (e.g. `getSingleMetric('auth_login_total')`), not by import. Renaming a counter still compiles but silently breaks reporting. `metric-names.test.ts` guards against this.
- Only whole-number totals belong in `figures`. Never add one that could single out a person.
- Every route is authenticated, but the style differs between routes. See `routes.ts`.
- The module has no event subscriptions and no seeds.
