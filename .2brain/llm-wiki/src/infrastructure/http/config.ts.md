---
source: src/infrastructure/http/config.ts
source_sha256: be513e4964b77b4f3eb681f727aad2e095fb8b3655d5376e04ef155c1b6a3444
context_sha256: d227fbb30a5dce6656c9728500b4217ff134cab7f3ff8f85e56a980f9e653f6a
generated_at: 2026-12-29T06:05:26.774500+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/config.ts

## Purpose
Declares the HTTP layer's environment-driven configuration as typed, validated config slices built with `defineConfig`. It covers this deployment's own URLs and CORS origins, the rate limiter's window and Redis store, upload limits, the response cache's bounds, the idempotency ledger's retention, and SSE stream caps. It also provides a factory that turns rate-limit budgets into a config slice.

## Key elements
- `siteConfig` (`site`): `NODE_URL`, `NODE_FRONTEND_URL` and `NODE_CORS_ORIGIN`, which default to localhost values. `NODE_FRONTEND_URL` and `NODE_CORS_ORIGIN` are required (min length 1) in production only.
- `rateLimitConfig` (`rate-limit`): `NODE_RATE_LIMIT_WINDOW_MS` (default `MINUTE_MS`, min 1) and the `limits` Redis settings `NODE_RATE_LIMIT_REDIS_URL`, `NODE_RATE_LIMIT_REDIS_PASSWORD` (both `sensitive`) and `NODE_RATE_LIMIT_REDIS_PREFIX` (default `rate-limit`).
- `uploadConfig` (`uploads`): `NODE_MAX_UPLOAD_BYTES`, `NODE_UPLOAD_STAGING_PATH` (default is `node-api-uploads` under the OS temp dir), and `NODE_PENDING_IMAGE_URL` / `NODE_PENDING_THUMBNAIL_URL` (placeholder image paths).
- `responseCacheConfig` (`response-cache`): `NODE_REDIS_CACHE_DEV_TTL_MAX` and `NODE_REDIS_CACHE_MAX_BYTES`.
- `idempotencyConfig` (`idempotency`): `NODE_IDEMPOTENCY_RETENTION_HOURS` (min 1).
- `sseConfig` (`sse`): `NODE_SSE_MAX_STREAMS_PER_USER` (default 12) and `NODE_SSE_MAX_STREAMS` (default 2000), both counted per process.
- `rateLimitBudgetConfig(name, budgets)`: builds a config slice from `RateLimitBudget[]`. Each budget becomes an `int` field keyed by its `environmentVariable`, with default `defaultMax` and min 1.

## Relationships
- Uses `defineConfig` from `src/infrastructure/config/define.ts` and the `csv`, `int` and `text` field builders from `src/infrastructure/config/fields.ts`.
- Takes the defaults for upload, response-cache and idempotency values from `sharedDefaults` in `@infrastructure/config/defaults.generated`. That file is not in the neighbor list.
- Takes `MINUTE_MS` from `src/domain-primitives/time.ts` for the rate-limit window default.
- `rateLimitBudgetConfig` reads rate-limit budgets that come from the manifest (`AppModule.rateLimits`) or from `INFRASTRUCTURE_RATE_LIMITS`.
- The neighbor files cover the consumers (`limits-redis.ts`, the cache, idempotency, rate-limit and upload middlewares, `sse.ts`, `uploads.ts`, `origins.ts`, `frontend-link.ts`) and the config aggregators (`src/app/config.ts`, `src/kernel/module-config.ts`, `src/modules/account/oauth/config.ts`). This file's content doesn't show which of them import which slice.

## Notes
- `NODE_FRONTEND_URL` keeps a localhost default for developers, but in production the check reads the raw variable, so the default does not satisfy it. An unset value would point reset, verify, delete and email-change links, and the OAuth landing page, at `localhost`.
- The SSE caps exist because a held stream is never counted by the request limiter. Opens past either cap are refused. The per-user cap also bounds open tabs, since each tab that shows live data holds its own stream.
- Per-budget rate limits are not declared here. They are generated from manifests.
