---
source: src/modules/observability/openapi.yaml
source_sha256: 14e03efce2164cab4c141104e04a60708e8e9a6f26c80341f1bd9cbcc593f6e4
context_sha256: a2cc1f038b2542f09cb4c04e781ee627141ea1d6b18c4629be64fcd2d17fcdfc
generated_at: 2026-12-29T06:31:52.957713+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract (`observability — module contract`, version `0.1.0`) for the observability module's HTTP surface. It declares the module's operations under a single `Observability` tag (`x-family: Core`) and the schemas that only this module's paths use. Shared pieces (error responses, pagination parameters, the `Problem` schema, `CacheControlNoStore` header) are referenced from `shared/contracts/openapi.root.yaml`.

## Key elements
- **Tag `Observability`**: operational endpoints for metrics, health, audit and events. Protected endpoints require the admin role, and open live streams are capped per account (`RATE_LIMITED`).
- **`GET /observability/events`** (`getObservabilityEvents`): Server-Sent Events stream (`text/event-stream`). It sends `metrics.snapshot` on connect, then periodic `metrics.updated` and `heartbeat` events. Auth is `cookieAuth`. Responses: 401 and 403.
- **`GET /observability/health`** (`getObservabilityHealth`): detailed, authenticated readiness snapshot for a dashboard. It includes uptime, memory, system and telemetry-wiring detail. `dependencies` does no I/O and reads existing adapter connection state. `jobs`, `queues` and `outbox` are read live. Auth is `bearerAuth` with scope `read:ObservabilitySnapshot`. The 200 response returns `ObservabilityHealth`.
- **`GET /observability/metrics`** (`getObservabilityMetrics`): raw Prometheus text (exposition format 0.0.4) for scraping. Auth is `metricsBearer`. Responses: 401, 503 (no metrics token configured, `application/problem+json`) and 500 (`text/plain`, marked `x-not-problem: true`). Both 503 and 500 set `Cache-Control: no-store`.
- **`GET /observability/metrics/overview`** (`getObservabilityMetricsOverview`): JSON KPI summary for dashboards, returned as `ObservabilityMetricsSummary`. It includes totals other modules add. Scope: `read:ObservabilitySnapshot`.
- **`GET /observability/audit`** (`listObservabilityAuditEntries`): most recent INCIDENT events from the persisted audit trail, newest first, returned as `AuditLogsResponse`.
  - Filters: `actor`, `action`, `outcome` (`success` or `failure`), `since` (exclusive) and `until` (inclusive).
  - Shared `PageParam` and `PageSizeParam` handle paging. There is no `sort`.
  - Responses: 401, 403 and 422.
- **`components.securitySchemes.metricsBearer`**: HTTP bearer scheme for the static Prometheus scrape credential. It is not a session token, an `sk_...` key or a `pat_...` token.
- **`components.schemas`**: includes `ObservabilityHealthTelemetry`. Its required booleans are `loki`, `otel`, `umami` and `faro`. Its `analytics` object has `provider` (`umami`, `posthog` or `none`) and `configured`. The schemas `ObservabilityHealth`, `ObservabilityMetricsSummary` and `AuditLogsResponse` are referenced by the paths. Their definitions are not visible in the shown portion.

## Relationships
- **`shared/contracts/spectral.yaml`**: shared lint ruleset. The `x-not-problem` marker on the 500 response is presumably there so that lint can skip the "errors are Problem bodies" expectation. The visible content doesn't confirm this.
- **`src/modules/observability/asyncapi.yaml`**: the module's event-side contract. The SSE endpoint `/observability/events` and its `metrics.snapshot`, `metrics.updated` and `heartbeat` events are the HTTP-visible side of it.
- **`src/modules/observability/module.ts`**: the module implementation. Comments in the spec refer to its guards `requirePermissionViaCookie` (events) and `isMetricsScraper` (metrics).
- **`shared/contracts/openapi.root.yaml`**: the source of shared `$ref` targets (`Unauthorized`, `Forbidden`, `ValidationError`, `PageParam`, `PageSizeParam`, `CacheControlNoStore`, `Problem`).

## Notes
- The events stream uses the HttpOnly refresh cookie because an `EventSource` cannot set an `Authorization` header.
- The metrics endpoint uses a static bearer token because Prometheus cannot log in or refresh a token. With no token configured it returns 503 instead of opening up.
- `/observability/health` is distinct from the container liveness probe (`GET /livez`) and the load-balancer readiness probe (`GET /readyz`).
- Telemetry flags show what a deployment is wired to, read from the environment and never probed. They are deliberately kept out of `status`.
- Audit `ip` values are keyed digests (`hmac:` plus 12 hex characters). They can be compared across rows but not read. Entries expire after a deployment-configured retention (180 days by default).
- Audit `meta.totalItems` counts all incidents matching the filters, not just the returned page.
- The audit endpoint's description says it needs the "platform operator's observability key", but its declared security is `bearerAuth` with `read:ObservabilitySnapshot`.
