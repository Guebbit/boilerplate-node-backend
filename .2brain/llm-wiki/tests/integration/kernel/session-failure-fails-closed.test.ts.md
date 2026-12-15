---
source: tests/integration/kernel/session-failure-fails-closed.test.ts
source_sha256: b03c41fbc72b476834553eadff66340329a37859f4dd9717f9c32f7c00559778
context_sha256: 2ff327eff88fce6c18ce1da7ba93a6015ec7780429038d6aaf4d026c941f3f15
generated_at: 2026-12-14T13:11:46.743486+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/kernel/session-failure-fails-closed.test.ts

## Purpose
Integration test, run over real HTTP with supertest, checking that a failure to resolve a session is treated as a server fault and not as an anonymous guest. Only a resolver "miss" (a refused token or cookie) produces 401. Any rejection from the resolver reaches the global error handler and returns 500, or 503 for an outage. Only the auth resolver is faked. The file is tagged `// requires-module: observability`.

## Key elements
- `fromBearer` and `watchCookie`: `jest.fn` mocks that stand in for the resolver's bearer-token and stream-cookie lookups.
- `registerAuthResolver({...})`: installs the fake resolver. `fromCookie` always returns `{ miss: 'malformed' }`, `cookieAuthenticates` returns `false`, and `clearDeadCookie` is a mock.
- Express `app` with these routes, followed by the real `handleUncaughtError`:
  - `/public`: `getAuth` only.
  - `/protected`: `getAuth` and `isAuth`.
  - `/account/login`: a POST route that the contract marks `security: []`.
  - `/stream/session`: `requireSessionViaCookie()`.
  - `/stream/permission`: `requirePermissionViaCookie('read', 'ObservabilitySnapshot')`.
- `admitted`: stores the request the session stream guard let through, so the recheck can be run on it later.
- `openStream()`: opens `/stream/session` with a resolved customer context (`asCustomer('user-1')`) and returns the admitted request.
- Test groups:
  - **A session that cannot be resolved** (bearer):
    - An unexpected error gives 500 on both protected and public routes.
    - A `MongooseServerSelectionError` gives 503.
    - A `miss` gives 401. On a public route the response also carries `WWW-Authenticate: Bearer error="invalid_token"`.
    - A `miss` on the security-open login route still returns 200.
  - **A stream cookie that cannot be resolved**, run for both stream routes:
    - An outage gives 503.
    - An unexpected error gives 500.
    - A `miss` gives 401.
    - On `/stream/permission`, a resolved context without roles makes the rule check throw, and the response is 500, not 401.
  - **An open stream whose recheck cannot be answered**:
    - A `miss` makes `stillSignedInViaCookie` resolve `false` without logging a warning.
    - Any other rejection makes `stillSignedInViaCookie` and `stillHoldsRuleViaCookie(request, 'read', 'Note')` resolve `false`. Each logs a `'Session recheck failed'` warning with the error.

## Relationships
- `@kernel/authentication`: `registerAuthResolver` is how the fake resolver is injected.
- `@kernel/middlewares/authorizations`: the code under test: `getAuth`, `isAuth`, `requireSessionViaCookie`, `requirePermissionViaCookie`, `stillSignedInViaCookie` and `stillHoldsRuleViaCookie`.
- `@app/error-handling`: `handleUncaughtError` is mounted last, so the 500 and 503 mappings come from the real handler.
- `@infrastructure/adapters/logger`: the `logger` is spied on to check the recheck-failure warning, and that none is logged for a plain `miss`.
- `tests/support/callers`: `asCustomer` builds the authenticated context used to open the stream.

## Notes
- `cookieParser()` is registered after the bearer routes and before the stream routes. Only the stream routes read cookies.
- Stream requests send the session cookie as `__Host-session=stream.token`.
- The recheck tests overwrite `request.sessionRecheck` on the admitted request to simulate a miss or a failure.
- `warn` is spied on with `jest.spyOn` and is never restored in this file. The file also has no `afterEach` to reset it.
- The `fromBearer` and `watchCookie` mocks are reset in each group's `beforeEach`, and the recheck group has no such reset.
