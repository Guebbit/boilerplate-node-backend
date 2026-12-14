---
source: tests/integration/kernel/session-failure-fails-closed.test.ts
source_sha256: 325c35521b8f1aa3074690ec1aa7b43216882db1a4458f87a0196dc48ccd9e3c
context_sha256: 2ff327eff88fce6c18ce1da7ba93a6015ec7780429038d6aaf4d026c941f3f15
generated_at: 2026-12-14T08:38:40.225575+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/kernel/session-failure-fails-closed.test.ts

## Purpose
Integration test verifying that a failure to resolve a session is treated as a fault, not as an anonymous guest. It runs over real HTTP (supertest) through `getAuth`, `isAuth`, the stream cookie guards and the real global error handler, faking only the auth resolver. Only a resolver *miss* (a refused token) yields 401 `invalid_token`, except on a route whose contract takes no sign-in. Any other rejection reaches the error handler (500, or 503 for an outage).

## Key elements
- `fromBearer` / `watchCookie`: `jest.fn` mocks that control what the faked resolver returns for bearer tokens and stream session cookies.
- `registerAuthResolver({...})`: installs the fake resolver. `fromCookie` always returns `{ miss: 'malformed' }`, `cookieAuthenticates` returns `false`, and `clearDeadCookie` is a mock.
- Test `app` (Express):
  - `/public`: `getAuth` only.
  - `/protected`: `getAuth` + `isAuth`.
  - `/config`: `getAuth` only. The comment says the contract marks it `security: []`, so it is exempt.
  - `/stream/session`: `requireSessionViaCookie()`. It stores the admitted request in `admitted`.
  - `/stream/permission`: `requirePermissionViaCookie('read', 'Note')`.
  - `handleUncaughtError` is registered last.
- `openStream()`: admits a stream through the real guard with an `asCustomer('user-1')` context and returns the captured request.
- Test groups:
  - **Unresolvable session (bearer):**
    - An unexpected error gives 500 on both protected and public routes.
    - An outage (`MongooseServerSelectionError`) gives 503.
    - A `miss` gives 401, with `WWW-Authenticate: Bearer error="invalid_token"` on the public route.
    - A `miss` is still let through (200) on `/config`.
  - **Unresolvable stream cookie:**
    - An outage gives 503, an unexpected error gives 500 and a `miss` gives 401, on both stream routes.
    - A resolved context with no roles makes the rule check throw, giving 500 instead of 401.
  - **Open-stream recheck:**
    - A `miss` makes `stillSignedInViaCookie` resolve `false` without a warning.
    - Any other failure in `stillSignedInViaCookie` or `stillHoldsRuleViaCookie` resolves `false` and logs a "Session recheck failed" warning.

## Relationships
- `@kernel/authentication`: supplies `registerAuthResolver`, which is how the fake resolver is injected.
- `@kernel/middlewares/authorizations`: the code under test (`getAuth`, `isAuth`, `requireSessionViaCookie`, `requirePermissionViaCookie`, `stillSignedInViaCookie`, `stillHoldsRuleViaCookie`).
- `@app/error-handling`: `handleUncaughtError` maps the thrown errors to 500/503 responses.
- `@infrastructure/adapters/logger`: the `logger` is spied on (`warn`) to check the recheck warning, or its absence.
- `tests/support/callers`: `asCustomer` builds the auth context for the admitted stream.

## Notes
- Mocks are reset in `beforeEach` for the bearer and cookie groups. The recheck group does not reset `watchCookie` or the `warn` spy itself, and `openStream()` re-primes `watchCookie` on each call.
- The recheck tests overwrite `request.sessionRecheck` on the admitted request to simulate failures.
- `cookieParser()` is mounted after the bearer routes and before the stream routes, since only the stream guards read cookies.
