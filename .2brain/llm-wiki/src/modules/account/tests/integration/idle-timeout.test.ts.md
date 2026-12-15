---
source: src/modules/account/tests/integration/idle-timeout.test.ts
source_sha256: c1ae6aa61f0b9f63030b3dfe2ef2ea8df39108dfe8dc7202ec6451b14e7a470a
context_sha256: 4971018a53244748e27af7a42bbf6121572181bab6fc80e9a267eddb42e36016
generated_at: 2026-12-14T11:31:16.656280+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/idle-timeout.test.ts

## Purpose
Integration tests that exercise the staff idle timeout and staff session lifetime cap over real HTTP, in both session modes (`jwt` and `cookie`). They check that an idle staff session ends with `401 SESSION_IDLE` and is revoked, that customers are never idled out, and that requests marked passive don't count as activity. They also check the `activity` countdown fields returned to clients.

## Key elements
- `MODES`: `['jwt', 'cookie']`. Used with `describe.each` to run the suites in each session mode.
- `LIMIT` (1800 s): the staff idle limit. It is set through `NODE_SESSION_IDLE_TIME_STAFF` in a top-level `beforeEach`.
- `CAP` (86 400 s): the staff lifetime cap, set through `NODE_SESSION_LIFETIME_STAFF`.
- `signInAs(role, remember?)`: creates a verified `customer` or `editor`, logs in with `transport: 'bearer'`, and returns `{ user, bearer }`.
- `idleFor(userId, seconds)`: backdates `lastUsedAt` on the user's sessions in `sessionModel`.
- `signedInFor(userId, seconds)`: backdates `startedAt` and sets `lastUsedAt` to now.
- `signInStaff()`: logs in an editor with the default transport and returns the `__Host-session` refresh cookie via `cookieHeader`.
- Test suites:
  - **Idle timeout, per mode:**
    - A session within the limit carries on.
    - A session past the limit gets `401 SESSION_IDLE` and its session rows are removed. Public reads such as `/locales` also return `SESSION_IDLE`.
    - Customers are never idled out, and setting the limit to `0` disables the timeout.
    - An ordinary request refreshes `lastUsedAt`, while a request with the `Session-Passive: true` header does not.
    - `activity.idleRemainingSeconds` and `activity.idleTimeoutSeconds` are checked, counted from the saved stamp for passive requests and from now otherwise.
    - `activity.lifetimeRemainingSeconds` is present for staff under a cap. It is absent for customers, and absent for staff when the cap is `0`.
    - `POST /account/sessions/current/touch` returns the idle clock for staff and none for customers, who get `lastActiveAt` only.
  - **`POST /account/refresh` (jwt mode):** an idled-out staff family gets `401 SESSION_IDLE` and is removed. A family within the limit refreshes with `200`.
  - **Lifetime cap, per mode:** a busy staff session past the cap gets a plain `401 UNAUTHORIZED` and is revoked. A session inside the cap carries on, and customers are never capped. The visible cases here stop partway, and the file continues beyond them.

## Relationships
- `@tests/http` (`tests/support/http.ts`): provides `api()`, the HTTP client used for all requests.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): `setupTestDb()` is called at module level to prepare the test database.
- `@tests/environment` (`tests/support/environment.ts`): `setEnvironment` sets the session mode, idle limit and lifetime cap per test.
- `@tests/cookies` (`tests/support/cookies.ts`): `cookieHeader` extracts the refresh cookie from a login response.
- `@modules/users/tests/factories`: `createUser` and `PLAIN_PASSWORD` for creating and logging in test users.
- `../../model`: `sessionModel`, used to backdate session timestamps directly.
- `../factories` (`src/modules/account/tests/factories.ts`): `sessionRowsOf` reads a user's remaining session rows to confirm revocation.
- `@kernel/access/tenant` (`src/kernel/access/tenant.ts`) and `@modules/access/tests/factories`: `DEPLOYMENT_TENANT_ID` and `seedMembership` are imported. Their use isn't visible in the portion shown.
- `tests/support/api.ts` is listed as a neighbor, but the file doesn't import it directly.

## Notes
- Tests are time-based. They backdate DB timestamps rather than waiting or faking timers.
- The activity-stamp tests sleep 100 ms because the stamp is written off the request's path.
- The idle-remaining assertions allow a window of a few seconds, because the value is floored so the client's countdown never outlasts the server's.
- An idle staff session returns `SESSION_IDLE`. A lifetime-cap expiry returns a generic `UNAUTHORIZED`.
