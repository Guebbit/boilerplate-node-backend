---
source: tests/support/http.ts
source_sha256: 97019dfc5f605204ec9bd159695d319a7893e35b87e9482efecbbcc083144ff1
context_sha256: c4dc9d5c360096b2758b02136facf6593efa96779fa0ba176c0b5e777d2fa4ec
generated_at: 2026-12-25T00:52:45.714254+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/http.ts

## Purpose
HTTP-level test harness. Where unit suites call services and repositories directly, these helpers drive the fully mounted express app the way a client does: routing, middleware, auth, serialization and the error handler. That is the only layer where a response can be compared to `openapi.yaml`. Accounts are created for real and signed in through `POST /account/login`, so tests hold real sessions.

## Key elements
- `api` (re-exported from `./api`): the supertest entry point for requests against the app.
- `authenticateAs(role = 'user' | 'admin')`: creates a verified user (`customer` membership, or an admin) and logs it in. Resolves to `{ user, token, bearer }`.
- `authenticateAsRole(role)`: same, for an arbitrary tenant role name. Each role gets its own email and username (`<role>@example.com`). The `unverified` role gets no `verifiedAt`.
- `loginCompleting(email, password, body, { arm })`: logs in through `/account/login`. If the response says `mfaRequired`, it finishes the challenge through `/account/login/2fa` with a generated code. Returns the raw supertest response.
- `loginBearer(email, password = PLAIN_PASSWORD, body, { arm })`: logs in with `transport: 'bearer'` and returns a `Bearer …` string. It reads `token` or `sessionToken` from the response and throws if the login fails or returns no credential.
- `bearerForCookie(cookie)`: turns a session cookie into a bearer. A `ses_…` value is used directly. Any other value is treated as a refresh token and exchanged through `POST /account/refresh`.
- `staleBearerFor(user, tier)`: returns a bearer that is past a step-up tier's window but still usable. It freezes the clock, logs in with `remember: 'short'`, advances time by `reauthWindowSeconds(tier) + 1` seconds, then refreshes.
- `authenticateUser` (private): the shared login round trip behind `authenticateAs` and `authenticateAsRole`.

## Relationships
- `src/kernel/config.ts`: supplies `reauthWindowSeconds`, which `staleBearerFor` uses to size the clock advance.
- `src/modules/account/tests/factories.ts`: the header and imports suggest this lives under `@modules/users/tests/factories`, which provides `createUser`, `createAdminUser` and `PLAIN_PASSWORD`. Treat the exact factory location as unconfirmed.
- Account contract tests (`account-view`, `api`, `code-delivery`, `lifecycle`, `login-paths`, `oauth`, `reauth`, `session-view`, `two-factor`): the HTTP-driving consumers this harness is built for. The file content does not show which helpers each one imports.
- Account integration tests (`auth-events`, `auth-hardening`, `auth-races`): likewise listed as neighbors and probably use these login helpers. The file does not show this.
- Sibling support modules imported here: `./api`, `./cookies` (`cookieValue`, `setCookie`), `./clock` (`freezeDate`, `advanceDate`) and `./authenticator` (`armStaffAuthenticator`, `withLoginCode`).

## Notes
- `createApp()` in `src/app.ts` builds the app without starting a server, Mongo, Redis or a queue. The database comes from `setupTestDb()` (in-memory Mongo). Redis is optional because a cache failure counts as a miss.
- `loginCompleting` arms a staff authenticator by default. Pass `arm: false` for suites that enrol the app themselves.
- `transport: 'bearer'` is ignored in `jwt` mode. In `cookie` mode it makes login return a `ses_…` id, so the helpers work in either mode.
- `staleBearerFor` freezes the clock. The caller must restore it with `jest.useRealTimers()` in an `afterEach`.
- For unverified-user behavior, build the user with `createUser({}, 'unverified')` instead of changing the `authenticateAs` default.
