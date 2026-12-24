---
source: tests/support/rate-limit-harness.ts
source_sha256: a300dedab8941b32901e094a8635a78e180111bc256db9d9e170b0845f2f7ff3
context_sha256: e3ee96833f581937d702316be49b9ee7669b7fe4852bac75c2d3c2b260f6a602
generated_at: 2026-12-24T04:33:37.600135+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/rate-limit-harness.ts

## Purpose
Test helpers for driving a rate limiter in isolation over real HTTP. A stubbed Express app (`tests/support/express.ts`) runs no real middleware, and the fully mounted app (`tests/support/http.ts`) brings routing, auth and serialization that are irrelevant to a limiter. This file provides a minimal app and a way to rebuild limiters with a small budget.

## Key elements
- `withReloadedRateLimits(modulePath, overrides, pick)`: sets the environment variables in `overrides` and imports the rate-limit module again from an empty module registry. It then returns whatever `pick` extracts from the fresh module. This is needed because `express-rate-limit` reads its options once, at construction.
  - It uses `jest.isolateModulesAsync` instead of `jest.resetModules()`, so the file's own registry is restored afterwards.
  - It uses `withEnvironmentOverrides`, so the environment is restored whether the import succeeds or throws.
- `appAnswering(status, trustProxyHop, ...limiters)`: builds an Express app with JSON body parsing and `cookieParser()`. It mounts `POST /route` behind the given limiter handlers, and the route always replies with `status` and a `{}` JSON body. If `trustProxyHop` is true it sets `trust proxy` to 1, so `X-Forwarded-For` becomes `request.ip`.
- `statusOf(pending)`: awaits a supertest request and returns only its status code.

## Relationships
- `tests/support/environment.ts`: supplies `withEnvironmentOverrides`, which `withReloadedRateLimits` wraps around the reload.
- The following suites are listed as graph neighbors of this file. Their contents aren't visible here, so this page can't say which helpers each one uses:
  - `src/modules/notes/tests/integration/rate-limit-429.test.ts`
  - `tests/integration/kernel/owner-token-rate-limit.test.ts`
  - `tests/integration/refusal-request-id.test.ts`
  - `tests/unit/infrastructure/http/middlewares/rate-limit-store.test.ts`

## Notes
- By the time a test file runs, `tests/support/setup-environment.ts` has already raised every limiter budget. A case that wants a small budget has to reload the module through `withReloadedRateLimits`.
- Using `jest.resetModules()` instead could load mongoose twice and fail a later case with "Cannot validate subdocument that does not have a parent".
- Only the address-block dimension needs `trustProxyHop`. It mirrors `NODE_TRUST_PROXY_HOPS` in the real app (see `docs/understand/security-decisions.md`).
- `cookieParser()` is mounted so key generators that read a cookie work as they do in the real app.
