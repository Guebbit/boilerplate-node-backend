---
source: src/modules/observability/openapi.yaml
source_sha256: a6392a0a2b573f7ef3f607553bc8be9653a4badd9c9a76c6070b90301efbdf94
context_sha256: d4b2c4b898fde0002b8432cf408566b8c1dfde6a81c96d871960bc48c32d490a
generated_at: 2026-12-25T00:26:10.338726+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract (version `0.1.0`) for the observability module. It declares the module's HTTP endpoints under a single `Observability` tag (`x-family: Core`). The endpoints cover metrics, health, audit incidents and a live event stream. Shared responses, parameters and schemas are pulled from the root contract.

## Key elements
- **`GET /observability/events`** (`getObservabilityEvents`): Server-Sent Events stream (`text/event-stream`) for demo dashboards. It sends `metrics.snapshot` on connect, then periodic `metrics.updated` and `heartbeat` events. It uses `cookieAuth`, guarded by `requirePermissionViaCookie`. An EventSource can't set an Authorization header, so the HttpOnly refresh cookie is the credential. Responses: 401 and 403.
- **`GET /observability/health`** (`getObservabilityHealth`): authenticated, detailed readiness snapshot for a dashboard. It includes uptime, memory, system and telemetry-wiring detail. It is not the `/livez` or `/readyz` probe. `dependencies` does no I/O and reads adapter connection state. `jobs`, `queues` and `outbox` read live. It requires `bearerAuth` with scope `read:ObservabilitySnapshot` and returns `ObservabilityHealth`.
- **`GET /observability/metrics`** (`getObservabilityMetrics`): raw Prometheus text (exposition format 0.0.4) for scrapers. It uses `metricsBearer`, a static bearer credential checked by `isMetricsScraper`. Responses:
  - 401.
  - 503 when no metrics token is configured. It denies by default and returns `application/problem+json` with `Cache-Control: no-store`.
  - 500 as `text/plain` rather than a problem body, marked `x-not-problem: true`.
- **`GET /observability/metrics/overview`** (`getObservabilityMetricsOverview`): JSON KPI summary for dashboards (`ObservabilityMetricsSummary`), including totals other modules add. It requires `read:ObservabilitySnapshot`.
- **`GET /observability/audit`** (`listObservabilityAuditEntries`): the most recent incident events from the persisted audit trail, newest first, returning `AuditLogsResponse`. It requires `read:ObservabilitySnapshot`.
  - Query filters: `actor`, `action`, `outcome` (`success` or `failure`), `since` (exclusive), `until` (inclusive), plus shared `PageParam` and `PageSizeParam`.
  - Responses: 401, 403 and 422.
- **Local schemas** (the visible part of the file):
  - `ObservabilityHealthTelemetry` is a strict object with `loki`, `otel`, `umami` and `faro` booleans. `analytics` is `{provider: umami|posthog|none, configured}`.
  - `DependencyStatus` is the enum `ready | connecting | unavailable | disabled`.
  - The referenced `ObservabilityHealth`, `ObservabilityMetricsSummary` and `AuditLogsResponse` schemas are also local components. Their definitions are not shown here.

## Relationships
- **`shared/contracts/openapi.root.yaml`**: the source of the shared `Unauthorized`, `Forbidden` and `ValidationError` responses, the `PageParam` and `PageSizeParam` parameters, the `CacheControlNoStore` header and the `Problem` schema. These are referenced by relative `$ref`.
- **`src/modules/observability/asyncapi.yaml`**: sibling contract for the same module. The SSE stream at `/observability/events` is documented here as HTTP.
- **`src/modules/observability/authorization.yaml`**: sibling file for the same module. The `read:ObservabilitySnapshot` scope used in `bearerAuth` is the permission it presumably defines. This is inferred from the name, not shown in this file.

## Notes
- Three distinct credential types are used: `cookieAuth` (SSE), `metricsBearer` (Prometheus) and `bearerAuth` with a scope (JSON endpoints).
- `/observability/metrics` errors deliberately differ from the rest of the API. The 500 is Prometheus text, not RFC 7807 problem JSON.
- The audit endpoint lists incidents only (security refusals, failed sign-ins and second factors, replayed refresh tokens, webhook subscriptions disabled for failing). Tenant activity is excluded and belongs to `GET /audit`. Retention is deployment-configured (180 days by default). IP values are keyed HMAC digests (`hmac:` plus 12 hex characters). `meta.totalItems` counts all matches, not just the page.
- Telemetry flags in the health payload show what the deployment is wired to. They are read from the environment, never probed, and are kept out of `status`.
- Some descriptions mention an "operator role" and others an "observability key". Both sit behind the same `read:ObservabilitySnapshot` scope.
