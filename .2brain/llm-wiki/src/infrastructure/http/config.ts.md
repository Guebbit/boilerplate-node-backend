---
source: src/infrastructure/http/config.ts
source_sha256: be513e4964b77b4f3eb681f727aad2e095fb8b3655d5376e04ef155c1b6a3444
context_sha256: 996421308cbc7d776bb63b913f8dfa4fa938320a91a2983906b2149b65d64ad9
generated_at: 2026-12-29T05:17:38.105174+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/config.ts

## Purpose
Declares the HTTP layer's environment-driven configuration as typed, validated config slices built with `defineConfig`. It covers the deployment's own addresses, the rate limiter's window and Redis store, upload limits, the response cache's bounds, the idempotency ledger's retention, SSE stream caps, and a factory for per-budget rate-limit slices.

## Key elements
- `siteConfig` (`site`): `NODE_URL` and `NODE_FRONTEND_URL` default to localhost and must be non-empty. `NODE_CORS_ORIGIN` is a CSV list. `NODE_FRONTEND_URL` and `NODE_CORS_ORIGIN` are `productionOnly` required.
- `rateLimitConfig` (`rate-limit`): `NODE_RATE_LIMIT_WINDOW_MS` (default `MINUTE_MS`, min 1) and the `limits` Redis settings. These are `NODE_RATE_LIMIT_REDIS_URL` and `NODE_RATE_LIMIT_REDIS_PASSWORD`, both sensitive, and `NODE_RATE_LIMIT_REDIS_PREFIX` (default `rate-limit`).
- `uploadConfig` (`uploads`): `NODE_MAX_UPLOAD_BYTES`, `NODE_UPLOAD_STAGING_PATH` (default is `node-api-uploads` under the OS temp dir), and the pending image and thumbnail URLs.
- `responseCacheConfig` (`response-cache`): `NODE_REDIS_CACHE_DEV_TTL_MAX` (min 0) and `NODE_REDIS_CACHE_MAX_BYTES`.
- `idempotencyConfig` (`idempotency`): `NODE_IDEMPOTENCY_RETENTION_HOURS` (min 1).
- `sseConfig` (`sse`): `NODE_SSE_MAX_STREAMS_PER_USER` (default 12) and `NODE_SSE_MAX_STREAMS` (default 2000), both counted per process.
- `rateLimitBudgetConfig(name, budgets)`: builds a config slice from `RateLimitBudget[]`. It creates one `int` field per budget, keyed by `environmentVariable`, with `defaultMax` as the default and min 1.

## Relationships
- Built on `defineConfig` (`infrastructure/config/define`) and the `csv`, `int` and `text` field helpers (`infrastructure/config/fields`).
- Uses `sharedDefaults` from `infrastructure/config/defaults.generated` for the upload, response-cache and idempotency defaults.
- Uses `MINUTE_MS` from `domain-primitives/time` for the rate-limit window default.
- Takes the `RateLimitBudget` type from `@types`. Budget data comes from the manifest (`AppModule.rateLimits`) or `INFRASTRUCTURE_RATE_LIMITS`, per the docs comment.
- The neighbor files (`rate-limit.ts`, `limits-redis.ts`, `cache.ts`, `idempotency-model.ts`, `upload.ts`, `uploads.ts`, `sse.ts`, `origins.ts` and `frontend-link.ts`) sit in the same HTTP and infrastructure area. This file's content doesn't show how they consume these slices.

## Notes
- `NODE_FRONTEND_URL`'s production check reads the raw variable, so the localhost default does not satisfy it. If it is unset in a deployment, the reset, verify, delete and email-change links and the OAuth landing page would point at `localhost`.
- SSE caps exist because a held stream is never counted by the request limiter. Opens past either cap are refused.
- The per-user SSE cap also bounds open browser tabs, since each tab showing live data holds its own stream.
- The rate-limit Redis URL and password fields are marked `sensitive`.
