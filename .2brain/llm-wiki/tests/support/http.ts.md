---
source: tests/support/http.ts
source_sha256: 97019dfc5f605204ec9bd159695d319a7893e35b87e9482efecbbcc083144ff1
context_sha256: 6dc433d02c558fe54309720863ace583f42ec8aeb55e5dea7c8599a8e6087aee
generated_at: 2026-12-29T06:43:53.294107+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/http.ts

## Purpose

HTTP-level test harness. Unlike the unit suites, which call services and repositories directly, these helpers drive the fully mounted express app (via `createApp()` in `src/app.ts`) through routing, middleware, auth, serialization and the error handler. That is the only layer where a response can be compared to `openapi.yaml`. They create real accounts and sign them in through `POST /account/login`, so a test holds a real session. No server, Redis or queue is started. The database comes from `setupTestDb()` (in-memory Mongo), and Redis is optional because a cache failure counts as a miss.

## Key elements

- `api` — re-exported from `./api`. It is the supertest entry point that the other helpers use.
- `AuthenticatedTestUser` (internal interface) — the result of the `authenticateAs*` helpers: `{ user, token, bearer }`. `bearer` is a ready-to-use `Authorization` header value.
- `authenticateAs(role = 'user' | 'admin')` — creates a verified user and logs it in.
  - A `user` is a `customer`-membership account with `verifiedAt` set.
  - An `admin` comes from `createAdminUser`.
  - For unverified behaviour, tests build their own user with `createUser({}, 'unverified')`.
- `authenticateAsRole(role)` — creates a user for an arbitrary tenant role name, using a per-role email and username (`<role>@example.com`). Several roles can then be authenticated in one test without duplicate-key errors. The `unverified` role gets no `verifiedAt`.
- `loginCompleting(email, password, body?, options?)` — posts to `/account/login`. If the response is `mfaRequired`, it completes `/account/login/2fa` using `withLoginCode`. By default it first calls `armStaffAuthenticator(email)`. `{ arm: false }` skips that, for suites that enrol the authenticator app themselves. It returns the raw supertest response.
- `loginBearer(email, password = PLAIN_PASSWORD, body?, options?)` — logs in with `transport: 'bearer'` and returns `Bearer <token>`. It reads `token` or `sessionToken` from the response body. It throws if the login fails or returns no credential.
- `bearerForCookie(cookie)` — turns a session cookie into a bearer.
  - A `ses_…` value is used directly.
  - Otherwise it is treated as a refresh token and exchanged through `POST /account/refresh`.
- `staleBearerFor(user, tier)` — returns a bearer that is past the step-up window for `'sensitive'` or `'critical'` but still usable.
  - It freezes the clock and logs in with `remember: 'short'`.
  - It advances the clock by `reauthWindowSeconds(tier) + 1` seconds, then refreshes via `bearerForCookie`.
  - It reads the `__Host-session` cookie and throws if none is set.
- `authenticateUser` (internal) — shared login round trip for `authenticateAs` and `authenticateAsRole`.

## Relationships

- `src/kernel/config.ts` supplies `reauthWindowSeconds`, which `staleBearerFor` uses to size its clock advance.
- Imports from sibling support modules:
  - `./api`
  - `./cookies` (`cookieValue`, `setCookie`)
  - `./clock` (`freezeDate`, `advanceDate`)
  - `./authenticator` (`armStaffAuthenticator`, `withLoginCode`)
- Imports `createUser`, `createAdminUser` and `PLAIN_PASSWORD` from `@modules/users/tests/factories`, and the `UserDocument` type from `@modules/users`.
- The account contract tests under `src/modules/account/tests/contract/` and the integration tests (`auth-events.test.ts`, `auth-hardening.test.ts`) are neighbors in the dependency graph. They are consumers of this harness, along with `src/modules/account/tests/contract/support.ts`, `factories.ts` and `federated.ts`.

## Notes

- `staleBearerFor` freezes the clock and does not restore it. The caller must call `jest.useRealTimers()` in an `afterEach`.
- Going through the real login endpoint is deliberate. If login stops issuing usable tokens, every contract test fails.
- `loginBearer` works in both `jwt` and `cookie` auth modes. In `jwt` mode `transport: 'bearer'` is ignored and the access token comes back. In `cookie` mode it makes login return a `ses_…` id to use as a bearer.
- Staff accounts carry an authenticator app, and their role grants nothing without it. That is why login arms the authenticator by default.
