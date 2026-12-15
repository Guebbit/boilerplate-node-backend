---
source: tests/integration/refusal-request-id.test.ts
source_sha256: 12c3279ccc2e89b3b6fc165799cc5d473f6ccd6a19f414fad0463834dc9f0869
context_sha256: e2a11fa4bf4a5d1723cd11bef584d2224884093e26406dc8486df4492e2f8d40
generated_at: 2026-12-14T13:15:00.790253+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/refusal-request-id.test.ts

## Purpose
Integration test verifying that a request refused by the global rate limiter (HTTP 429) still carries an `x-request-id` header and is marked `Cache-Control: no-store`. The request-id middleware is mounted before the security/limiter layer so that refused callers (and support) have an id to quote, since the access log sits after the limiter and never records refused requests.

## Key elements
- `appWithGlobalLimit()` — builds a minimal Express app with the real `requestIdMiddleware`, then the real global `rateLimiter` (configured to allow 1 request, via `NODE_RATE_LIMIT_MAX: '1'`), then a `GET /anything` route returning 200 `{}`.
- Test "answers 429 with an x-request-id" — sends two requests; asserts the second returns 429 and its `x-request-id` header matches a UUID-shaped pattern.
- Test "answers 429 as no-store…" — same two-request flow; asserts the 429 response has `cache-control: no-store`, even though no route ran to set it.
- `afterEach(() => jest.resetModules())` — clears the module cache between tests so each gets a freshly loaded limiter.

## Relationships
- `tests/support/rate-limit-harness.ts` — supplies `withReloadedRateLimits` (imported as `@tests/rate-limit-harness`), which reloads the limiter module with the given env overrides and returns the selected export.
- `src/infrastructure/http/middlewares/rate-limit.ts` — dynamically imported; its `rateLimiter` export is the global limiter under test.
- `src/app/request-context.ts` — dynamically imported after the reload; its `requestIdMiddleware` is mounted ahead of the limiter.

## Notes
- The global budget is fixed when the limiter module loads, which is why the limiter is imported through the harness with env overrides, and why modules are reset after each test.
- The app is a minimal stand-in, not `createApp`; the real ordering of id middleware before `installSecurity` is only mirrored here, not exercised.
- The `no-store` assertion checks the header on a refusal where no route handler ran, so it must come from the limiter or middleware chain rather than a route.
