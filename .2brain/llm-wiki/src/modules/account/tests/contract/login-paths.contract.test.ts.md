---
source: src/modules/account/tests/contract/login-paths.contract.test.ts
source_sha256: 153c18860659d726dab3bef8fe80134aa0696b92e75b60290a031bb35dfbb621
context_sha256: 6ed5b3e11ab6d50fbe0a517626f0c205a85803332cdcdcf8cefbbd25a7e5860a
generated_at: 2026-12-14T11:27:17.785010+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/contract/login-paths.contract.test.ts

## Purpose
A contract test that checks, once and across every way of obtaining a session, the invariants those paths share. Earlier bugs each exposed a gap in a single path: an OAuth login that was audited or metriced wrongly, and a deactivated or soft-deleted account that could finish an OAuth login or a refresh. A table-driven suite replaces per-bug tests. Password login serves as the baseline the other paths are compared against.

## Key elements
- **Module doc**: defines two rules, each with its own table.
  - *Refusal*: no path may produce a session for a deactivated or soft-deleted account.
  - *Success*: password and OAuth login both go through `recordLoginSuccess`. Both must audit the caller's real role and increment `auth_login_total`.
- **`LoginPath` interface**: describes one entry point.
  - `name`
  - `attemptRefused(kind, auditSpy)`
  - `assertRefused(response)`
  - Optional `attemptSuccess(role)`, which returns `{ response, userId }`
  - Optional `successStatus`
- **`passwordPath`**: `POST /account/login`. A refused attempt must return 401. A successful one returns 200.
- **`oauthPath`**: the fake-provider callback, using the already-linked-identity branch. A refused attempt must return a 302 whose location contains `error=`, with no `__Host-session` or `isAuth` cookie. A successful one returns 302.
- **`continuationPath`**: continues a session that was minted before the account was banned or deleted.
  - In `jwt` mode it calls `POST /account/refresh`.
  - In `cookie` mode it calls `GET /account`.
  - Both are expected to return 401.
  - It is only in the refusal table.
- **Refusal `describe.each`**: runs over all three paths and both bad states. It asserts the path's own refusal shape and that no `AUTH_LOGIN` audit event with outcome `success` was emitted.
- **Success `describe.each`**: runs over password and OAuth, with membership `admin` audited as `admin` and `customer` audited as `user`. It asserts exactly one `AUTH_LOGIN` audit call, with the right `actorUserId`, `actorRole` and outcome. It also asserts `authLoginTotal.inc` was called with `{ status: 'success' }`.
- **Helpers**:
  - `fakeLogin()` does a full OAuth start-then-callback round trip.
  - `attemptCookies()` builds the `Cookie` header from the `__Host-oauth_state` and `__Host-oauth_verifier` cookies.
  - `badState(kind)` returns the document overrides for each refused state.
  - `FAKE_OAUTH_EMAIL` and `FAKE_OAUTH_PROVIDER_ID` are the fixed identity of the fake provider.
- **Armed-account section**: `armed()` builds a user with a TOTP second factor enabled. `ARMED_ATTEMPTS` lists how each path reaches such an account, and every path must stop at the challenge. Password and OAuth are visible in the shown content, and the rest is not shown.

## Relationships
- `@tests/contract` is imported for its side effects. `setupTestDb` (`tests/support/setup-test-db.ts`) sets up the test database.
- `api` (`tests/support/http.ts`) makes HTTP calls through the real routes. `setCookie` and `cookieHeader` (`tests/support/cookies.ts`) read and build cookies.
- `observePort` and `auditPortMock` (`tests/support/ports.ts`) replace and observe the audit port in `src/infrastructure/observability/audit.ts`, which the test mocks out.
- `src/modules/account/audit.ts` supplies the `AUTH_LOGIN` action name via `accountAuditActions`. `src/modules/account/metrics.ts` supplies `authLoginTotal`, which is spied on.
- `registerOAuthProvider` (`src/modules/account/oauth/providers/index.ts`) registers `fakeOAuthProvider` from `scenarios/support/doubles/account/oauth-fake.ts` under the name `fake`.
- `src/modules/account/session/config.ts` supplies `getSessionMode()`, which picks the continuation path's name and request.
- `createUser` and `PLAIN_PASSWORD` (`src/modules/users/tests/factories.ts`) and `userRepository` (`src/modules/users/repository.ts`) create accounts. The repository also links OAuth identities and loads and saves users to apply a bad state after login.

## Notes
- The audit module is replaced with a module mock rather than spied on. CommonJS namespace exports are non-configurable getters that `jest.spyOn` cannot redefine under every transform the repo uses.
- `auditSpy.mockClear()` runs right before each refused attempt. This keeps setup-time successful logins, such as the one the continuation path needs, from being counted as the refused attempt's audit.
- A refused password attempt still audits an `AUTH_LOGIN` failure, on purpose, so that blocked accounts cost an attacker as much as live ones. The test only forbids a success event.
- The refresh path is excluded from the success table deliberately. It audits `AUTH_TOKEN_REFRESHED` and increments `auth_refresh_total`, which is a different rule.
- The `fake` OAuth provider is registered in `beforeAll`, because production does not seed it. `afterEach` calls `jest.restoreAllMocks()`.
- `continuationPath.name` is computed at module load from `getSessionMode()`.
