---
source: tests/support/rate-limit-harness.ts
source_sha256: a300dedab8941b32901e094a8635a78e180111bc256db9d9e170b0845f2f7ff3
context_sha256: 1e743f48f400c0584c9f23b54733ca5b8767aa254db51604fd377692e93dfcb1
generated_at: 2026-12-14T13:29:34.362254+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/rate-limit-harness.ts

## Purpose
Test helpers for exercising a rate limiter in isolation over real HTTP. A limiter's behaviour comes from `express-rate-limit`'s own middleware, so the stub in `tests/support/express.ts` (no real middleware runs) is too little and the fully mounted app in `tests/support/http.ts` is too much (routing, auth and serialization are irrelevant here). This file provides a minimal Express app and a loader that rebuilds rate-limit modules with a small budget.

## Key elements
- **`withReloadedRateLimits(modulePath, overrides, pick)`** re-imports a rate-limit module with the given environment variables set and returns whatever `pick` selects from the fresh module instance.
  - It uses `jest.isolateModulesAsync` to give the import an empty module registry. It then restores the file's registry afterwards.
  - It wraps the import in `withEnvironmentOverrides`, so the environment is restored even if the import throws.
- **`appAnswering(status, trustProxyHop, ...limiters)`** builds an Express app with JSON body parsing and `cookieParser()`. It exposes `POST /route`, which runs the given limiter chain and then replies with `status` and a `{}` body. If `trustProxyHop` is true, it sets `trust proxy` to `1`, so `X-Forwarded-For` becomes `request.ip`.
- **`statusOf(pending)`** awaits a supertest request and returns its numeric status.

## Relationships
- Imports `withEnvironmentOverrides` from `tests/support/environment.ts`.
- The listed integration tests are consumers: `auth-hardening`, `auth-races`, `device-cookie-budget`, `identity-rate-limit`, `global-limit-refund`, `api-key-refusals` and `refusal-request-id`. Their rate-limit behaviour is driven through these helpers.
- `rate-limit-store.test.ts` (unit) is also a neighbour.
- The header comment names the account module's identity rate-limit test as the reference for how it's used.

## Notes
- `express-rate-limit` reads its options once, at construction. `tests/support/setup-environment.ts` has already raised every budget by the time a module is first imported. A case that needs a small budget must therefore reload the module through `withReloadedRateLimits`.
- It deliberately avoids `jest.resetModules()`. Swapping the registry under the test file would load mongoose twice and can fail a later case with "Cannot validate subdocument that does not have a parent".
- `trustProxyHop` is only needed for the address-block dimension. See `docs/understand/security-decisions.md#trust-proxy-and-the-two-ways-to-get-it-wrong`.
- `cookieParser()` is mounted so key generators that read cookies work as in the real app.
- `statusOf` exists so tests don't access `.status` directly on the awaited request.
