---
source: src/infrastructure/http/config.ts
source_sha256: 720b75043b4374934b80949f2005c037d1bc6972b1dc5bc77b30f9e4282934fc
context_sha256: 996421308cbc7d776bb63b913f8dfa4fa938320a91a2983906b2149b65d64ad9
generated_at: 2026-12-19T04:38:52.116798+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/config.ts

## Purpose
Declares the HTTP layer's environment-driven configuration as typed, validated config slices: the deployment's own addresses, the rate limiter's store, upload limits, response-cache bounds, idempotency retention and SSE stream caps. It also provides a factory that turns rate-limit budgets into the same kind of slice.

## Key elements
- `siteConfig` (`site`): `NODE_URL`, `NODE_FRONTEND_URL` and `NODE_CORS_ORIGIN` (a CSV list). The frontend URL and CORS origin both have localhost defaults, but both are required in production (`productionOnly`).
- `rateLimitConfig` (`rate-limit`): `NODE_RATE_LIMIT_WINDOW_MS` (default `MINUTE_MS`, min 1), the sensitive `NODE_RATE_LIMIT_REDIS_URL` and `NODE_RATE_LIMIT_REDIS_PASSWORD`, and `NODE_RATE_LIMIT_REDIS_PREFIX` (default `rate-limit`).
- `uploadConfig` (`uploads`): max upload bytes, the staging path (default `<tmpdir>/node-api-uploads`), and the pending image and thumbnail URLs.
- `responseCacheConfig` (`response-cache`): the dev TTL max (min 0) and the max cached bytes.
- `idempotencyConfig` (`idempotency`): `NODE_IDEMPOTENCY_RETENTION_HOURS` (min 1).
- `sseConfig` (`sse`): `NODE_SSE_MAX_STREAMS_PER_USER` (default 12) and `NODE_SSE_MAX_STREAMS` (default 2000), both counted per process.
- `rateLimitBudgetConfig(name, budgets)`: builds a config slice from `RateLimitBudget[]`. Each budget becomes an `int` field, keyed by its `environmentVariable`, with `defaultMax` as the default and min 1.

## Relationships
- Built with `defineConfig` from `src/infrastructure/config/define.ts` and the `csv`, `int` and `text` field builders from `src/infrastructure/config/fields.ts`.
- Uses `MINUTE_MS` from `src/domain-primitives/time.ts` and the `RateLimitBudget` type from `src/types/index.ts`.
- The module comment ties these slices to the HTTP layer. The neighbors that match their concerns are the rate-limit, cache, idempotency-model and upload middlewares, `limits-redis.ts`, `sse.ts`, `uploads.ts`, `origins.ts` and `frontend-link.ts`. Only the exports are visible here, not how each neighbor imports them.
- The `rateLimitBudgetConfig` comment says its budget data lives on the module manifest or in `INFRASTRUCTURE_RATE_LIMITS`. `src/kernel/module-config.ts` and `src/app/config.ts` are plausible callers, but that isn't visible here.

## Notes
- `NODE_FRONTEND_URL` is required in production, and the check reads the raw variable, so the localhost default does not satisfy it. Unset, reset, verify, delete and email-change links and the OAuth landing page would point at `localhost`.
- SSE caps exist because held streams are never counted by the request limiter. Opens past either cap are refused.
- Per-budget rate limits are not declared here. They are generated from manifests.
- Upload, response-cache and idempotency defaults come from a generated `sharedDefaults` object (`defaults.generated`).
