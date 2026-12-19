---
source: src/modules/observability/services/health.ts
source_sha256: aa0869921b43d357f61bbf0e34ee05f8e80c4c5b8cc02a29cda492ba6a04425c
context_sha256: 6d608731ce2fa4dbe7eed627b7a0dc29da42c7bab8298dbbca981bba3d12a352
generated_at: 2026-12-19T06:22:56.249177+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/services/health.ts

## Purpose
Builds the payload for `GET /observability/health`: dependency state, telemetry sink configuration, process and system resources, and each job's last outcome. It lives with the observability services so the payload shape stays next to the readers it assembles, not in the controller that serves it.

## Key elements
- `buildObservabilityHealth()` is the file's only export. It returns `Promise<ObservabilityHealth>`. It awaits `jobHealth()`, `queueHealth()` and `outboxCounts()` in parallel. It then reads `processSnapshot()`, `dependencyHealth()` and `resolveAnalyticsProvider()` synchronously. The returned object has these fields:
  - `status`: `overallStatus(dependencies)`.
  - `environment`: `nodeEnvironment()`, or the string `'unset'` if undefined.
  - `service`: `loggingConfig().NODE_SERVICE_NAME`.
  - `runtimeVersion`: `process.version`.
  - `uptimeSeconds`: from the process snapshot.
  - `dependencies`: `database`, `cache` and `queue`, each as `{ status }`.
  - `telemetry`: see below.
  - `memory`: taken from the snapshot.
  - `system`: `platform`, `cpuCount` and `loadAvg`, read from `node:os`.
  - `jobs`, `queues` and `outbox`.
  - `timestamp`: an ISO string.
- `telemetry` holds these fields:
  - `loki`, `otel`, `umami` and `faro`: booleans derived from whether the matching config value is set.
  - `analytics`: `{ provider: name, configured }`, taken from the resolved analytics provider.

## Relationships
- `dependency-health.ts` supplies `dependencyHealth` and `overallStatus`. The top-level `status` is folded from these.
- `job-health.ts` supplies `jobHealth` for the `jobs` field.
- `parked-jobs.ts` supplies `queueHealth` for the `queues` field, which reports dead-letter depth per worker queue.
- `process-snapshot.ts` supplies `processSnapshot` for uptime and memory.
- `@kernel/outbox` supplies `outboxCounts`, the live counts of waiting and parked events.
- `@infrastructure/observability/analytics` supplies `resolveAnalyticsProvider`.
- Config sources:
  - `@infrastructure/runtime/config`: `nodeEnvironment`, `loggingConfig`, `tracingConfig`.
  - `../config` (`observabilityConfig`): the Loki host and the Faro collector URL.
  - `@infrastructure/observability/config` (`analyticsConfig`): the Umami host.
- `src/types/index.ts` provides the `ObservabilityHealth` type, imported as `@types`.
- `src/modules/observability/tests/unit/health-identity.test.ts` is the related unit test.

## Notes
- `status` is folded only from `dependencies`. `telemetry` is deliberately excluded: those sinks are written to, so losing one costs visibility rather than capability.
- `telemetry` values are configuration flags read from the environment. They are not reachability probes.
- `telemetry.umami` and `telemetry.faro` describe frontend observability. They are separate from the backend's `analytics` block.
- `analytics.configured` shows whether the selected provider has the credentials it needs. The code comments say a provider selected without credentials warns once and then discards every event.
- Each dependency is an object rather than a bare string so that per-dependency fields such as latency can be added later without breaking the shape.
- Memory is reported in bytes, with the same four fields the SSE stream publishes.
- The code comment says an unset `NODE_ENV` counts as a deployment (see `isRelaxedEnvironment`), which is why it is reported as `'unset'`.
