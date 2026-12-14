---
source: tests/integration/refusal-request-id.test.ts
source_sha256: 12c3279ccc2e89b3b6fc165799cc5d473f6ccd6a19f414fad0463834dc9f0869
context_sha256: e2a11fa4bf4a5d1723cd11bef584d2224884093e26406dc8486df4492e2f8d40
generated_at: 2026-12-14T08:41:14.873563+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/refusal-request-id.test.ts

## Purpose
Integration test verifying that a request refused by the global rate limiter (HTTP 429) still carries an `x-request-id` header and is marked `Cache-Control: no-store`. The id middleware is mounted before the security/limiter layer, and the access log sits after the limiter, so the header is the only identifier a refused caller or support task can quote.

## Key elements
- `appWithGlobalLimit()` — builds a minimal Express app. It loads the real `rateLimiter` via `withReloadedRateLimits` with `NODE_RATE_LIMIT_MAX: '1'`, then mounts the real `requestIdMiddleware`, then the limiter, then a `GET /anything` route returning 200 `{}`.
- Test "answers 429 with an x-request-id" — sends two requests; asserts the second returns 429 and its `x-request-id` matches a UUID-shaped pattern (8-4-4-4-12 hex, case-insensitive).
- Test "answers 429 as no-store…" — same two-request sequence; asserts 429 and `cache-control` equal to `no-store`, even though no route ran to set it.
- `afterEach(() => jest.resetModules())` — clears the module registry between tests so each gets a fresh limiter with a fresh budget.

## Relationships
- `src/app/request-context.ts` — supplies `requestIdMiddleware`, imported dynamically and mounted first in the test app.
- `src/infrastructure/http/middlewares/rate-limit.ts` — supplies `rateLimiter`, the real global limiter under test. It is imported lazily through the harness.
- `tests/support/rate-limit-harness.ts` — supplies `withReloadedRateLimits` (imported as `@tests/rate-limit-harness`). It reloads the limiter module with the given env overrides and extracts the export via the selector callback.

## Notes
- The limiter's global budget is fixed when its module loads. That is why the harness reloads the module with `NODE_RATE_LIMIT_MAX=1`, and why the test uses a minimal app instead of the full app.
- The test app mimics only the relevant ordering from `createApp` (id middleware before limiter). It does not exercise `installSecurity` itself.
- The first request in each test uses up the budget of one. The second is the refused one that the assertions check.
