---
source: src/modules/account/tests/unit/routes.test.ts
source_sha256: 4bfb8ffd8c4cc168fee7243e28c8a90225ecb254e71cdd3af14a8a8c8c01f25e
context_sha256: 6ea2c6abeda5b58f1f55b679ea2718dddaa9f38c5e53f3b6f5e8e3a5144f7691
generated_at: 2026-12-25T00:13:41.169537+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/routes.test.ts

## Purpose
Unit tests that pin the structure of the account module's Express router. They check which endpoints are mounted, which guards and rate limiters each route carries, and in what order. A type checker can't see these arrangements, and getting them wrong could allow account takeover.

## Key elements
- **Imports from `@tests/routes`**: `routeSignatures`, `routerMiddleware`, `guardsOn`, `chainOf` and `effectiveRouteTable`. These helpers inspect the router. Mock factories (`cacheMock`, `securityMock`, `storageMock`) replace the cache, rate-limit and upload middleware modules through `jest.mock`.
- **`TOKEN_BEARING`**: routes whose credential is a URL token or cookie, such as `POST /restore`, the confirm routes, `/refresh` and `/logout`. They must not carry `isAuth`.
- **`RATE_LIMITED`**: routes that must carry all four `credentials-*` limiters. `POST /signup` and `POST /password/reset` are excluded on purpose.
- **`SESSION_KEYED`**: `POST /password`, `POST /email-change` and `POST /reauth`. These run `isAuth` first and key the per-account budget on `credentials-signed-in`.
- **`ACCOUNT_GROUP`**: nine routes paired with `read` or `write`. Each uses `isAuthOrOwnerToken` (not `isAuth`) and requires the `Account` permission with that action.
- **`AUTHENTICATED`**: routes outside the Account group that must have `isAuth`.
- **Test groups**:
  - *what is mounted*: asserts the exact ordered list of 46 route signatures. Router-level middleware must be exactly `['getAuth', 'noStore']`, and every route must have `noStore`.
  - *authorization*:
    - `AUTHENTICATED` routes require `isAuth`.
    - `TOKEN_BEARING` routes, and `POST /login`, `POST /signup` and `POST /password/reset`, must not have it.
    - Account-group routes get the permission check above.
    - No route outside the Account group carries `requirePermissionGuard`.
    - `DELETE /tokens/expired` is not mounted.
  - *credential rate limiting*: the limiter order is identity or signed-in, then device, address and block. `isAuth` must come before `credentials-signed-in`. No route outside `RATE_LIMITED` may carry any `credentials-*` limiter.
  - *signup and reset rate limiting*: `POST /signup` carries `signup-identity`, `signup-address` and `signup-block`. `POST /password/reset` carries the matching `reset-*` set. Neither carries `credentials-*`.
  - *per-mailbox mail budget*: `mailRecipientLimiter` must come after the route's `-block` limiter and before `humanChallengeGate`, on both routes.

## Relationships
- **`src/modules/account/routes.ts`**: the subject under test. The file imports its `router` and inspects the middleware and handler chain on each route.
- **`tests/support/routes.ts`** (imported as `@tests/routes`): supplies the router-introspection helpers and the mock factories for the cache, rate-limit and upload middleware. The mocks make the limiters and guards show up in chains under readable names such as `credentials-device` and `noStore`.

## Notes
- The three `jest.mock` calls lazily `requireActual('@tests/routes')` to build their mocks. They sit before the `router` import so the mocks are in place when the router loads.
- Route order in the mounted-endpoints test is asserted exactly, so adding or reordering a route requires updating that list.
- Token-bearing routes are intentionally public. Adding `isAuth` to them is a regression, because those callers have no access token.
- The code comments say a per-route credential budget on non-credential routes would waste login allowance, and that the global brake covers those routes.
