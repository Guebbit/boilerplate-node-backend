---
source: tests/support/http.ts
source_sha256: 97019dfc5f605204ec9bd159695d319a7893e35b87e9482efecbbcc083144ff1
context_sha256: ebdc02837d26a65dd1b3516e6eff88fd9dacde2935df88d7f05535eaf544fbd7
generated_at: 2026-12-14T13:27:05.200410+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/http.ts

## Purpose
HTTP-level test harness. Where unit suites call services and repositories directly, these helpers drive the app the way a client does: through routing, middleware, auth, serialization and the error handler. That is the only layer where a response can be compared to `openapi.yaml`. The helpers create real accounts and sign them in through `POST /account/login`, so each test holds a real session.

## Key elements
- `api` (re-exported from `./api`): the supertest entry point for the mounted app. The file's header says `createApp()` builds that app without starting a server, Mongo, Redis or a queue.
- `authenticateAs(role = 'user' | 'admin')`: creates a verified user (`createUser(..., 'customer')` or `createAdminUser`), logs it in, and returns `{ user, token, bearer }`.
- `authenticateAsRole(role)`: the same, for any preset tenant role name. The email and username are derived from the role (`${role}@example.com`), so several roles can be authenticated in one test. The `unverified` role gets no `verifiedAt`.
- `loginCompleting(email, password, body?, { arm? })`: posts `/account/login`. If the response is `mfaRequired`, it completes `/account/login/2fa` with a code from `withLoginCode`. It arms the staff authenticator first unless `arm: false`. It returns the raw response.
- `loginBearer(email, password = PLAIN_PASSWORD, body?, options?)`: logs in with `transport: 'bearer'` and returns `Bearer <token>`. It reads `body.token` or `body.sessionToken`, and throws if the login fails or returns no credential.
- `bearerForCookie(cookie)`: turns a session cookie into a bearer. A `ses_…` value is used directly. Otherwise the cookie is exchanged through `POST /account/refresh`.
- `staleBearerFor(user, tier)`: freezes the clock and logs in with `remember: 'short'`. It then advances time past `reauthWindowSeconds(tier)` plus one second, and returns a bearer from the `__Host-session` cookie. The result is a token that is past the step-up window but still usable.
- `AuthenticatedTestUser` (internal interface) and `authenticateUser` (internal helper): the shared login round trip behind `authenticateAs` and `authenticateAsRole`.

## Relationships
- `@kernel/config` (`src/kernel/config.ts`): supplies `reauthWindowSeconds`, which `staleBearerFor` uses to compute the clock advance.
- Contract tests (`account-view`, `api`, `code-delivery`, `lifecycle`, `login-paths`, `oauth`, `reauth`, `session-view`, `two-factor` under `src/modules/account/tests/contract/`), their `support.ts`, and the integration tests (`auth-events`, `auth-hardening`, `auth-races`, `cookie-hardening`): these are the neighbors in the dependency graph, and they appear to be the consumers of these helpers.
- Sibling support modules: `./cookies` (`cookieValue`, `setCookie`), `./clock` (`freezeDate`, `advanceDate`), `./authenticator` (`armStaffAuthenticator`, `withLoginCode`) and `./api`.
- `@modules/users/tests/factories`: supplies `createUser`, `createAdminUser` and `PLAIN_PASSWORD`.

## Notes
- Login goes through the real endpoint rather than hand-signed tokens. If login stops issuing usable tokens, every test that uses these helpers fails.
- `loginBearer` works in both `jwt` and `cookie` modes. In `cookie` mode, `transport: 'bearer'` makes login return a `ses_…` id to send as a bearer.
- `staleBearerFor` freezes the clock, and the caller must restore it with `jest.useRealTimers()` in an `afterEach`.
- `authenticateAs` produces a verified `customer` account. A test of unverified behaviour should build its own user with `createUser({}, 'unverified')`.
- Redis is optional in tests: a cache failure is treated as a cache miss. The database comes from `setupTestDb()` (in-memory Mongo).
- Staff accounts need an authenticator app, so `loginCompleting` arms one by default. Suites that enrol the app themselves pass `arm: false`.
