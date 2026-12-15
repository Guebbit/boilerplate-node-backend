---
source: src/modules/observability/metrics-scraper.ts
source_sha256: 78126da7d886bdf2d1257a1c9bfb80e613b70beefd72aed8ed35f489868943f3
context_sha256: 8f00945eb1837977c0c7f6a594d4ede62f18ce2e55797ab0d6c756c94a7530a3
generated_at: 2026-12-14T12:09:19.997273+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/metrics-scraper.ts

## Purpose
Express middleware that guards the Prometheus scrape endpoint (`GET /observability/metrics`) with a static bearer credential. Prometheus cannot hold a session, so the bearer token the other observability routes check (`read:ObservabilitySnapshot`) isn't usable there. It lives beside the route it guards (it is an auth guard, not rate limiting) and is deliberately kept off the module's barrel, since it is wiring rather than published language.

## Key elements
- `isMetricsScraper(request, response, next)` — the only export. Behavior:
  - Reads `NODE_METRICS_TOKEN` from `observabilityConfig()`. If it is unset, it logs a warning and rejects with **503** (deny by default).
  - Extracts the token from the `Authorization` header. The `Bearer ` scheme is required; a header without it is treated as an empty token.
  - Compares with `constantTimeEqual(expected, provided)`. On mismatch it rejects with **401**.
  - On match it calls `next()`.
  - Rejections go through `rejectResponse(response, status, [])`.
  - When a non-empty but wrong token is supplied, it first records a security event with the `SECURITY_METRICS_TOKEN_INVALID` audit action and `{ route: request.path }`. A missing token is treated as a probe and is not recorded.

## Relationships
- `src/infrastructure/security/constant-time.ts` — `constantTimeEqual` does the token comparison, avoiding the prefix leak of `===`.
- `src/infrastructure/http/response.ts` — `rejectResponse` builds the 401/503 responses.
- `src/infrastructure/http/request.ts` — `callerContextOf` supplies the caller context for the security event.
- `src/infrastructure/observability/security-events.ts` — `recordSecurityEvent` records invalid-token attempts.
- `src/infrastructure/adapters/logger.ts` — the `logger` export reports a missing `NODE_METRICS_TOKEN`.
- `src/modules/observability/audit.ts` — provides `observabilityAuditActions`, used for the invalid-token audit action.
- `src/modules/observability/config.ts` — provides `observabilityConfig()` and `NODE_METRICS_TOKEN`.
- `src/modules/observability/tests/unit/metrics-scraper.test.ts` — unit tests for this guard.

## Notes
- If `NODE_METRICS_TOKEN` is unset, every request gets a 503. The endpoint is closed rather than open.
- The missing-token warning is wrapped in `// Stryker disable all` / `restore all`, so mutation testing skips it.
- The `Bearer ` prefix must match exactly, including case and the trailing space.
- See `docs/modules/observability.md#why-the-metrics-endpoint-has-its-own-credential` for the rationale.
