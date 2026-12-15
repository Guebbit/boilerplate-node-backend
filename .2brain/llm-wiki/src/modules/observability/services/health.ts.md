---
source: src/modules/observability/services/health.ts
generated_at: 2026-12-14T12:10:20.245317+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/services/health.ts

## Purpose
Builds the payload for `GET /observability/health`: dependency state, telemetry sink configuration, process and system resources, and the last outcome of every job. It sits beside the module's other services so the payload shape lives with the readers it assembles, not in the controller that serves it.

## Key elements
- `buildObservabilityHealth()` is the only export. It returns `Promise<ObservabilityHealth>`. It awaits `jobHealth()`, `queueHealth()` and `outboxCounts()` in parallel, then reads the synchronous sources.
- The returned object has these fields:
  - `status`: `overallStatus(dependencies)`.
  - `environment`: `nodeEnvironment()`, or `'unset'` when it is undefined.
  - `service`: `loggingConfig().NODE_SERVICE_NAME`.
  - `runtimeVersion`: `process.version`.
  - `uptimeSeconds`: from `processSnapshot()`.
  - `dependencies`: `database`, `cache` and `queue`, each shaped as `{ status }`.
  - `telemetry`: see below.
  - `memory`: from the process snapshot, in bytes.
  - `system`: `platform`, `cpuCount` and `loadAvg` from `node:os`.
  - `jobs`, `queues` and `outbox`: the results of the parallel calls above.
  - `timestamp`: an ISO string.
- `telemetry` holds these fields:
  - `loki`, `otel`, `umami` and `faro`: booleans derived from config values (`NODE_LOKI_HOST`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `NODE_UMAMI_HOST`, `NODE_FARO_COLLECTOR_URL`).
  - `analytics`: `{ provider, configured }`, taken from `resolveAnalyticsProvider()`.

## Relationships
- `./dependency-health` supplies `dependencyHealth()` and `overallStatus()`.
- `./job-health` supplies `jobHealth()`.
- `./parked-jobs` supplies `queueHealth()`, the dead-letter depth per worker queue.
- `./process-snapshot` supplies `processSnapshot()`, which provides uptime and memory.
- `@kernel/outbox` supplies `outboxCounts()`, the live waiting and parked event counts.
- `@infrastructure/observability/analytics` supplies `resolveAnalyticsProvider()`.
- `@infrastructure/runtime/config` supplies `nodeEnvironment`, `loggingConfig` and `tracingConfig`.
- `../config` supplies `observabilityConfig` (Loki host, Faro collector URL).
- `@infrastructure/observability/config` supplies `analyticsConfig` (Umami host).
- `@types` (`src/types/index.ts`) defines `ObservabilityHealth`.
- `services/index.ts` and the `health-identity` unit test are not referenced by this file, so it shows no direct interaction with either.

## Notes
- `status` is computed from `dependencies` only. A dependency that is down, such as Redis, gives `degraded`. `telemetry` is deliberately excluded from that fold, because losing a sink costs visibility, not capability.
- The `telemetry` flags report configuration, not reachability. They are not probes.
- `telemetry.umami` and `telemetry.faro` describe frontend observability. `telemetry.analytics` describes the backend's own product-event provider.
- `analytics.configured` separates "provider not configured" from "a different provider is in use". A provider selected without credentials discards events.
- An unset `NODE_ENV` is reported as `'unset'` because it counts as a deployment (see `isRelaxedEnvironment`).
- `memory` is in bytes and uses the same four fields as the SSE stream, so the two can be compared directly.
- Each `dependencies` entry is an object rather than a bare string, so fields such as latency can be added later without breaking the shape.
