---
source: tests/support/rate-limit-harness.ts
source_sha256: a300dedab8941b32901e094a8635a78e180111bc256db9d9e170b0845f2f7ff3
context_sha256: 34457f5ebd5941aa948b2a5fdc8f904fdeeb42872ca21287cafb7785be1a5bee
generated_at: 2026-12-14T08:49:45.930868+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/rate-limit-harness.ts

## Purpose
Test helpers for driving a rate limiter in isolation over real HTTP. A limiter's behaviour comes from `express-rate-limit`'s own middleware, so neither the stub in `tests/support/express.ts` (no real middleware runs) nor the fully mounted app in `tests/support/http.ts` (routing, auth and serialization are irrelevant to the property under test) fits. This file supplies a minimal Express app and a module-reloading helper instead.

## Key elements
- `withReloadedRateLimits(modulePath, overrides, pick)`: re-imports a rate-limit module with the given environment variables set, then returns whatever `pick` extracts from the fresh module instance. It runs inside `withEnvironmentOverrides` and `jest.isolateModulesAsync`.
- `appAnswering(status, trustProxyHop, ...limiters)`: builds an Express app with JSON body parsing and `cookieParser()`. It exposes `POST /route`, which runs the given limiter chain and then replies with `status` and `{}`. If `trustProxyHop` is true it sets `trust proxy` to `1`, so `X-Forwarded-For` becomes `request.ip`.
- `statusOf(pending)`: awaits a supertest request and returns only its HTTP status.

## Relationships
- `tests/support/environment.ts`: supplies `withEnvironmentOverrides`, which `withReloadedRateLimits` uses to set the variables for the import and restore them afterwards.
- `tests/unit/infrastructure/http/middlewares/rate-limit-store.test.ts` and `tests/integration/refusal-request-id.test.ts`: listed as graph neighbours. The file itself shows no direct imports from them, but they are the kind of suites these helpers are written for.

## Notes
- `express-rate-limit` reads its options once, at construction. A limiter's budget is therefore fixed when its module is first imported. Per the file's comments, `tests/support/setup-environment.ts` has already raised every budget by then, so a case needing a small budget must re-import the module from an empty registry.
- `jest.isolateModulesAsync` is used instead of `jest.resetModules()`. A reset would swap the registry under the test file and make mongoose run as two copies, which fails later cases with "Cannot validate subdocument that does not have a parent".
- `withEnvironmentOverrides` restores the environment whether the import resolves or throws. A variable left changed would fail a later case in the file rather than the one that changed it.
- `cookieParser()` is mounted so that key generators reading a cookie work as they do in the real app.
- `trustProxyHop` mirrors `NODE_TRUST_PROXY_HOPS` and is only needed for the address-block dimension. See `docs/understand/security-decisions.md#trust-proxy-and-the-two-ways-to-get-it-wrong`.
- `statusOf` exists to avoid accessing the status directly on the awaited request.
