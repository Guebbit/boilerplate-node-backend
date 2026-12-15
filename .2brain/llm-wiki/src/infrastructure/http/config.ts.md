---
source: src/infrastructure/http/config.ts
source_sha256: 720b75043b4374934b80949f2005c037d1bc6972b1dc5bc77b30f9e4282934fc
context_sha256: d227fbb30a5dce6656c9728500b4217ff134cab7f3ff8f85e56a980f9e653f6a
generated_at: 2026-12-14T10:40:02.746078+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/config.ts

## Purpose
Declares the HTTP layer's configuration: this deployment's own addresses, the rate limiter's window and Redis store, upload limits, response cache bounds, idempotency ledger retention, and SSE stream caps. Each group is a named config object built with `defineConfig`, with typed and validated environment-variable fields.

## Key elements
- `siteConfig` (`site`): `NODE_URL`, `NODE_FRONTEND_URL` and `NODE_CORS_ORIGIN`. All default to localhost values. The frontend URL and CORS origin are additionally required in production (`productionOnly`).
- `rateLimitConfig` (`rate-limit`): `NODE_RATE_LIMIT_WINDOW_MS` (default `MINUTE_MS`, min 1) and the `limits` Redis settings (`..._REDIS_URL`, `..._REDIS_PASSWORD`, both `sensitive`, and `..._REDIS_PREFIX`, default `rate-limit`).
- `uploadConfig` (`uploads`): max upload bytes, staging path (default `<os tmpdir>/node-api-uploads`), and the pending image and thumbnail URLs.
- `responseCacheConfig` (`response-cache`): dev TTL max (seconds, min 0) and max cached bytes (min 1).
- `idempotencyConfig` (`idempotency`): `NODE_IDEMPOTENCY_RETENTION_HOURS` (min 1).
- `sseConfig` (`sse`): `NODE_SSE_MAX_STREAMS_PER_USER` (default 12) and `NODE_SSE_MAX_STREAMS` (default 2000), both counted per process.
- `rateLimitBudgetConfig(name, budgets)`: a factory that turns a list of `RateLimitBudget` entries into a config. Each budget becomes an `int` field keyed by its `environmentVariable`, defaulting to `defaultMax` with min 1.

## Relationships
- Built on `defineConfig` (`src/infrastructure/config/define.ts`) and the `csv`, `int` and `text` field helpers (`src/infrastructure/config/fields.ts`).
- `MINUTE_MS` comes from `src/domain-primitives/time.ts`.
- `RateLimitBudget` is a type from `@types`. The budget data lives on a module manifest or in `INFRASTRUCTURE_RATE_LIMITS`. The `rateLimitBudgetConfig` factory is how that data becomes config.
- The neighbor files (`src/infrastructure/http/middlewares/rate-limit.ts`, `src/infrastructure/http/middlewares/cache.ts`, `src/infrastructure/http/middlewares/idempotency-model.ts`, `src/infrastructure/http/middlewares/upload.ts`, `src/infrastructure/http/uploads.ts`, `src/infrastructure/http/sse.ts`, `src/infrastructure/http/origins.ts`, `src/infrastructure/http/frontend-link.ts`, `src/infrastructure/adapters/limits-redis.ts`, `src/app/config.ts`, `src/kernel/module-config.ts`, `src/modules/account/oauth/config.ts`) are related in the dependency graph. Their specific use of these exports is not visible in this file.

## Notes
- `NODE_FRONTEND_URL` keeps a localhost default for developers. The production check reads the raw variable, so the default does not satisfy it. Unset in production, the reset, verify, delete and email-change links and the OAuth landing page would point at `localhost`.
- SSE caps exist because a held stream is never counted by the request limiter. Opens past either cap are refused. The per-user default of 12 is about six tabs, at two streams per tab for staff (bell + dashboard).
- Per-budget rate limits are not declared here. They are generated from manifests.
