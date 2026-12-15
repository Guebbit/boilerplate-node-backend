---
source: src/modules/account/tests/contract/support.ts
source_sha256: 119c90a35bd528783deae250b52123a368bc5b87d87817630c1f9290b7d3848d
context_sha256: df0fdc533646f2e003b615e9ebbf439d2bb05e6785f125e02b20c1a5026b8b77
generated_at: 2026-12-14T11:28:07.235648+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/contract/support.ts

## Purpose
Shared setup helpers for the account contract test suites. They log users in while keeping both the bearer and the session cookie. They also hide the differences between `jwt` and `cookie` session modes, so the suites don't branch on mode themselves.

## Key elements
- **`loginWithCookie(overrides?)`**
  - Creates a user with `createUser(overrides)`.
  - Posts to `/account/login` with the user's email and `PLAIN_PASSWORD`.
  - Throws if the status isn't 200, or if no `__Host-session` cookie is set.
  - Returns `{ user, bearer, jwtCookie }`.
  - `bearer` is `Bearer <body.token>` in `jwt` mode. Otherwise it falls back to the cookie's value, which is the `ses_…` session id.
  - The doc comment says this keeps the cookie that `authenticateAs` drops. `current`, logout and refresh depend on that cookie.
- **`bearerIn(response)`**
  - Builds `Bearer …` from `body.token`, then `body.sessionToken`, then an empty string.
  - Meant for login, re-proof and password-change responses.
- **`claimedAmr(response, userId)`**
  - Returns the `amr` claim of the session a response opened.
  - In `jwt` mode it decodes `body.token` with `jose`'s `decodeJwt`.
  - In `cookie` mode it reads the `amr` of the newest session row from `sessionRowsOf(userId)`, or `[]` if there is none.

## Relationships
- Reads `getSessionMode()` from `src/modules/account/session/config.ts` to choose between the JWT and database paths in `claimedAmr`.
- Uses `api()` from `@tests/http` (`tests/support/http.ts`) to issue the login request.
- Uses `setCookie` and `cookieValue` from `@tests/cookies` (`tests/support/cookies.ts`) to read the session cookie.
- Uses `createUser` and `PLAIN_PASSWORD` from `src/modules/users/tests/factories.ts`.
- Uses `sessionRowsOf` from `src/modules/account/tests/factories.ts`.
- The module header says the contract suites share it. The `api.contract.test.ts`, `oauth.contract.test.ts` and `reauth.contract.test.ts` tests sit next to it as neighbors.

## Notes
- `bearerIn` and `claimedAmr` both rely on the login-shaped response body. Under `jwt` mode that body contains `token`. Under `cookie` mode a `bearer`-transport caller gets `sessionToken` instead.
- `claimedAmr` assumes the newest session row, taken with `rows.at(-1)`, belongs to the response being checked. This presumably relies on `sessionRowsOf` returning rows in creation order.
