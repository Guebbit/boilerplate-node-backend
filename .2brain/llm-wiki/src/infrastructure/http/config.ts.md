---
source: src/infrastructure/http/config.ts
generated_at: 2026-12-14T07:49:14.118104+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/config.ts

## Purpose
Declares the HTTP layer's environment-driven configuration as a set of named, typed config slices built with `defineConfig`. It covers this deployment's own addresses, the rate limiter's store, upload limits, response-cache bounds, idempotency retention, and SSE stream caps. It also exports a factory that turns rate-limit budgets into a config slice.

## Key elements
- `siteConfig` (`site`): `NODE_URL`, `NODE_FRONTEND_URL` and `NODE_CORS_ORIGIN` (a CSV list). All three default to localhost values. `NODE_FRONTEND_URL` and `NODE_CORS_ORIGIN` are `productionOnly` required with `minLength: 1`.
- `rateLimitConfig` (`rate-limit`): the shared window `NODE_RATE_LIMIT_WINDOW_MS` (default `MINUTE_MS`, min 1) and the `limits` Redis settings. The Redis settings are `NODE_RATE_LIMIT_REDIS_URL` and `NODE_RATE_LIMIT_REDIS_PASSWORD`, both marked `sensitive`, plus `NODE_RATE_LIMIT_REDIS_PREFIX` (default `rate-limit`).
- `uploadConfig` (`uploads`): `NODE_MAX_UPLOAD_BYTES`, `NODE_UPLOAD_STAGING_PATH` (default `<tmpdir>/node-api-uploads`), and the placeholder URLs `NODE_PENDING_IMAGE_URL` and `NODE_PENDING_THUMBNAIL_URL`.
- `responseCacheConfig` (`response-cache`): `NODE_REDIS_CACHE_DEV_TTL_MAX` (min 0) and `NODE_REDIS_CACHE_MAX_BYTES` (min 1).
- `idempotencyConfig` (`idempotency`): `NODE_IDEMPOTENCY_RETENTION_HOURS` (min 1).
- `sseConfig` (`sse`): `NODE_SSE_MAX_STREAMS_PER_USER` (default 12) and `NODE_SSE_MAX_STREAMS` (default 2000). Both are per-process caps, and opens past either cap are refused.
- `rateLimitBudgetConfig(name, budgets)`: builds a config slice with one integer field (min 1) per `RateLimitBudget`. Each field is keyed by `budget.environmentVariable` and defaults to `budget.defaultMax`.

## Relationships
- Imports `defineConfig` from `src/infrastructure/config/define.ts` and the `csv`, `int` and `text` field builders from `src/infrastructure/config/fields.ts`.
- Takes its defaults for upload max bytes, response-cache TTL and size, and idempotency retention from a generated `sharedDefaults` module (`defaults.generated` under the infrastructure config directory).
- Uses `MINUTE_MS` from `src/domain-primitives/time.ts` and the `RateLimitBudget` type from `src/types/index.ts`.
- The module doc and the `rateLimitBudgetConfig` doc say the budget data lives on the module manifest (see `src/kernel/module-config.ts`) or in `INFRASTRUCTURE_RATE_LIMITS`. This file only turns that data into a validated config.
- The other HTTP and infrastructure neighbors (`origins.ts`, `frontend-link.ts`, `sse.ts`, `uploads.ts`, the cache, rate-limit, upload and idempotency middlewares, and `limits-redis.ts`) match the settings declared here. `src/app/config.ts` is also a neighbor. The file does not import any of them, so how each one consumes these configs is not shown here.

## Notes
- `NODE_FRONTEND_URL` has a localhost default for developers, but the production-only required check reads the raw variable. The default therefore does not satisfy it. If it were unset in a deployment, reset, verify, delete and email-change links and the OAuth landing page would point at `localhost`.
- SSE caps exist because a held stream is never counted by the request limiter. The default of 12 per user is about six tabs, at two streams per tab for a staff member (bell plus dashboard).
- The Redis URL and password fields have no defaults and are marked `sensitive`.
