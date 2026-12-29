---
source: tests/support/rate-limit-harness.ts
source_sha256: a300dedab8941b32901e094a8635a78e180111bc256db9d9e170b0845f2f7ff3
context_sha256: c88d7b3dda37f4a005ce3eadbee28f703abad301ba6dda7822b1bdace14626cf
generated_at: 2026-12-29T06:44:42.272289+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/rate-limit-harness.ts

## Purpose
Test helpers for driving a rate limiter in isolation over real HTTP. A stubbed Express (`tests/support/express.ts`) runs no real middleware, and the fully mounted app (`tests/support/http.ts`) pulls in routing, auth and serialization the limiter doesn't depend on. This file sits between the two. It builds a tiny app around the limiter chain under test and reloads rate-limit modules with small budgets.

## Key elements
- **`withReloadedRateLimits(modulePath, overrides, pick)`**: Re-imports a rate-limit module with the given environment variables set and returns whatever `pick` selects from the fresh module.
  - It exists because `express-rate-limit` reads its options once, at construction. The shared test setup has already raised every budget by then.
  - It uses `jest.isolateModulesAsync`, not `jest.resetModules()`, so the file's own module registry is restored afterwards.
  - It wraps the import in `withEnvironmentOverrides`, so the environment is restored whether the import resolves or throws.
- **`appAnswering(status, trustProxyHop, ...limiters)`**: Returns an Express app with `POST /route`. The route runs the given limiter handlers and then replies with `status` and `{}`.
  - The app uses `express.json()` and `cookieParser()`. The latter fills `request.cookies` for key generators that read a cookie.
  - When `trustProxyHop` is true it sets `trust proxy` to 1, so `X-Forwarded-For` becomes `request.ip`. Only the address-block dimension needs this.
- **`statusOf(pending)`**: Awaits a supertest request and returns only its status code.

## Relationships
- Imports `withEnvironmentOverrides` from `tests/support/environment.ts`.
- Rate-limit integration tests are its consumers. They are the neighbors in `account` (auth-hardening, auth-races, device-cookie-budget, identity-rate-limit), `api-keys` (global-limit-refund), `notes` (rate-limit-429), and `tests/integration` (api-key-refusals, every-route-is-rate-limited, kernel/owner-token-rate-limit, refusal-request-id).
- `tests/unit/infrastructure/http/middlewares/rate-limit-store.test.ts` is also a neighbor.
- The header comment points to a module's own identity rate-limit test as the example of this integration-level concern.

## Notes
- A case that needs a small budget must reload the module through `withReloadedRateLimits`. Limiters imported normally keep the raised budgets from `tests/support/setup-environment.ts`.
- `jest.resetModules()` is avoided on purpose. Swapping the registry would load mongoose twice and can fail a later case with "Cannot validate subdocument that does not have a parent".
- A leaked environment variable would fail a later case in the file rather than the one that leaked it, which is why restoration is handled centrally.
- The header comment says `no-restricted-imports` treats `express-rate-limit`'s middleware as an integration concern.
