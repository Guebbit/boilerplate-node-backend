---
source: tests/support/rate-limit-harness.ts
source_sha256: a300dedab8941b32901e094a8635a78e180111bc256db9d9e170b0845f2f7ff3
context_sha256: 3236965e6012434c2a67fa53af31ee318409b2ce7d7fba6fed13ba8b1f6f0b0a
generated_at: 2026-12-29T05:29:00.192610+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/rate-limit-harness.ts

## Purpose
Test helpers for exercising a rate limiter in isolation over real HTTP. Neither the stub in `tests/support/express.ts` (no real middleware runs) nor the fully mounted app in `tests/support/http.ts` (brings routing, auth and serialization that are irrelevant here) fits. These helpers give a minimal Express app and a way to rebuild a limiter with a small budget.

## Key elements
- **`withReloadedRateLimits(modulePath, overrides, pick)`**: Re-imports a rate-limit module with the given environment variables set, then returns whatever `pick` selects from the fresh module.
  - It runs the import inside `jest.isolateModulesAsync`, so the import gets an empty module registry and the file's own registry is restored afterwards.
  - It wraps the import in `withEnvironmentOverrides`, so the environment is restored whether the import resolves or throws.
- **`appAnswering(status, trustProxyHop, ...limiters)`**: Builds an Express app with `express.json()` and `cookieParser()`. It exposes `POST /route`, which runs the given limiter handlers and then replies with `status` and a `{}` body. If `trustProxyHop` is true, it sets `trust proxy` to 1, so `X-Forwarded-For` becomes `request.ip`.
- **`statusOf(pending)`**: Awaits a supertest request and returns only its status code. This avoids reading the status off the awaited expression directly.

## Relationships
- Imports `withEnvironmentOverrides` from `tests/support/environment.ts`.
- The graph lists these as related files, so they are presumably the consumers of these helpers:
  - `src/modules/notes/tests/integration/rate-limit-429.test.ts`
  - `tests/integration/every-route-is-rate-limited.test.ts`
  - `tests/integration/kernel/owner-token-rate-limit.test.ts`
  - `tests/integration/refusal-request-id.test.ts`
  - `tests/unit/infrastructure/http/middlewares/rate-limit-store.test.ts`
- The file's header comment points to a module's own identity rate-limit test as the pattern for these tests.

## Notes
- `express-rate-limit` reads its options once, when the limiter is constructed. `tests/support/setup-environment.ts` has already raised every budget by then, so a case that needs a small budget must reload the module through `withReloadedRateLimits`.
- It deliberately avoids `jest.resetModules()`. Swapping the registry under the test file would load mongoose twice, and a later case would fail with "Cannot validate subdocument that does not have a parent".
- `trustProxyHop` is only needed for the address-block dimension. It mirrors the real app's `NODE_TRUST_PROXY_HOPS` setting. The file points to `docs/understand/security-decisions.md#trust-proxy-and-the-two-ways-to-get-it-wrong` for background.
- `cookieParser()` is mounted so that key generators that read a cookie behave as they do in the real app.
- The `no-restricted-imports` lint rule treats importing `express-rate-limit`'s middleware as an integration concern, so this harness belongs with integration tests rather than unit tests.
