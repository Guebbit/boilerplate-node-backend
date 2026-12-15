---
source: src/modules/observability/openapi.yaml
source_sha256: a6392a0a2b573f7ef3f607553bc8be9653a4badd9c9a76c6070b90301efbdf94
context_sha256: b8639e1eac2ebea62010d8ee8d3d6b8511cf66c2214a6f3b4c9e2dc1d4e943fb
generated_at: 2026-12-14T12:09:50.012492+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract for the observability module (version `0.1.0`). It describes the operational endpoints under `/observability/*`: live events, health, Prometheus metrics, a JSON metrics overview, and recent incidents from the audit trail. All operations use the single `Observability` tag (`x-family: Core`).

## Key elements
- `GET /observability/events` (`getObservabilityEvents`): Server-Sent Events stream (`text/event-stream`). It sends `metrics.snapshot` on connect, then periodic `metrics.updated` and `heartbeat` events. It uses `cookieAuth`, and responds 401 or 403.
- `GET /observability/health` (`getObservabilityHealth`): detailed, authenticated readiness snapshot, returned as `ObservabilityHealth`. It includes uptime, memory, system and telemetry-wiring detail. `dependencies` does no I/O, because each value comes from adapter connection state. `jobs`, `queues` and `outbox` are read live. It needs `bearerAuth` with scope `read:ObservabilitySnapshot`.
- `GET /observability/metrics` (`getObservabilityMetrics`): raw Prometheus text (exposition format 0.0.4) for scrapers. It uses `metricsBearer` auth. It can return 401, 503 (no metrics token configured, `application/problem+json`) or 500 (`text/plain`, marked `x-not-problem: true`).
- `GET /observability/metrics/overview` (`getObservabilityMetricsOverview`): JSON KPI summary, returned as `ObservabilityMetricsSummary`. It needs `read:ObservabilitySnapshot`.
- `GET /observability/audit` (`listObservabilityAuditEntries`): most recent INCIDENT events, newest first, returned as `AuditLogsResponse`.
  - Filters are `actor`, `action`, `outcome` (`success` or `failure`), `since` (exclusive) and `until` (inclusive).
  - It also takes the shared `PageParam` and `PageSizeParam`.
  - It can return 401, 403 or 422.
- Local schemas under `components.schemas` include `ObservabilityHealthTelemetry`, `DependencyStatus` and the referenced response types above.
  - `ObservabilityHealthTelemetry` has booleans `loki`, `otel`, `umami` and `faro`, plus `analytics` (`provider`: `umami`, `posthog` or `none`, and `configured`).
  - `DependencyStatus` is one of `ready`, `connecting`, `unavailable`, `disabled`.

## Relationships
- `shared/contracts/openapi.root.yaml`: supplies the shared `Unauthorized`, `Forbidden` and `ValidationError` responses. It also supplies the `CacheControlNoStore` header, the `Problem` schema, and the `PageParam` and `PageSizeParam` parameters, all via relative `$ref`.
- `src/modules/audit-logs/openapi.yaml`: the audit endpoint's description contrasts it with a tenant admin's `GET /audit`. The file content shown does not reference it directly.
- `src/modules/observability/asyncapi.yaml` and `src/modules/observability/authorization.yaml`: sibling files for the same module. The visible content does not show how they connect. The `read:ObservabilitySnapshot` scope and the "operator role" wording suggest the authorization file is related.

## Notes
- `/observability/events` authenticates by cookie because an `EventSource` cannot set an `Authorization` header. The HttpOnly refresh cookie is the credential (guard: `requirePermissionViaCookie`).
- `/observability/metrics` uses a static bearer token (guard: `isMetricsScraper`) because Prometheus cannot log in or refresh a token. With no token configured it returns 503 instead of opening up.
- `/observability/health` is not the container liveness probe (`GET /livez`) or the load-balancer readiness probe (`GET /readyz`).
- The audit endpoint covers platform incidents only, such as `security.*` refusals, failed sign-ins and replayed refresh tokens. It does not cover customer activity.
  - `ip` values are keyed `hmac:` digests.
  - Retention is deployment-configured, 180 days by default.
  - `meta.totalItems` counts all matching incidents, not just the returned page.
- The telemetry flags show what the deployment is wired to, read from the environment and never probed. They are deliberately kept out of `status`.
