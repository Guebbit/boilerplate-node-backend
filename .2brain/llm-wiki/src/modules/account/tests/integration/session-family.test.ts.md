---
source: src/modules/account/tests/integration/session-family.test.ts
source_sha256: 2c1376861642ec65eba24e5e494cdbdd2aa02bfe4038d08473a558a4db5add33
context_sha256: e34ecc61474fdbf6c0e5771f44b714ba9a2fa447db6244ce8e4678d2263b9b69
generated_at: 2026-12-25T00:09:56.721418+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/session-family.test.ts

## Purpose
Integration tests verifying that a session keeps a single stable id across refresh-token rotation. Each refresh creates a new token row, so an id derived from the row would go stale after the first rotation. In that case, "log out that device" would act on a dead predecessor, report success, and leave the device signed in. The file also checks that reuse detection revokes the whole session family.

## Key elements
- `setupTestDb()` and a `beforeEach` that sets `NODE_MAIL_TRANSPORT` to `'outbox'`.
- `loginAs(email)`: POSTs `/account/login` with `PLAIN_PASSWORD`. It returns a `bearer` string (`Bearer <token>`) and the `__Host-session` refresh cookie as a `Cookie` header.
- `refresh(cookie)`: POSTs `/account/refresh` with the given cookie.
- `sessionIds(bearer)`: GETs `/account/sessions` and returns the listed ids, sorted.
- `describe('a session id across a refresh rotation')`:
  - The session id is identical before and after a refresh, and the refresh returns 200.
  - Revoking another device's session id, read before that device rotated, via `DELETE /account/sessions/:id` returns 204. The rotated cookie of the revoked device then gets 401 on refresh. The revoking device's own cookie still refreshes with 200.
- `describe('reuse detection with a session family')`:
  - Runs with `NODE_TOKEN_ROTATION_GRACE_MS=1000` and `NODE_TOKEN_REUSE_WINDOW_MS=600000`, and a frozen clock.
  - It starts a session with `startSession(user.id, ['pwd'], 0, RememberTier.short)` and rotates it once.
  - After `advanceDate(5000)`, which is past the grace window, replaying the original token rejects with `TokenReuseError`.
  - The successor token is then also rejected.
  - `afterEach` restores real timers.

## Relationships
- `src/modules/account/session/jwt.ts`: supplies `startSession`, `rotateRefreshToken`, and `TokenReuseError`, which the reuse test calls directly rather than over HTTP.
- `src/modules/users/tests/factories.ts`: `createUser` creates verified users, and `PLAIN_PASSWORD` is used for login.
- `src/types/index.ts`: provides `RememberTier`.
- `tests/support/http.ts`: `api()` is the HTTP test client.
- `tests/support/setup-test-db.ts`: `setupTestDb` sets up the database.
- `tests/support/environment.ts`: `setEnvironment` and `withEnvironmentOverrides` set env vars.
- `tests/support/cookies.ts`: `cookieHeader` extracts a named cookie from a response.
- `tests/support/clock.ts`: `freezeDate` and `advanceDate` control time.

## Notes
- In the revoke test, the target id is the one marked `current: false` in the listing. That listing is fetched with the revoking device's bearer and cookie, and it is fetched before the other device refreshes.
- Revocation is checked through behaviour, not the database. The test expects the revoked device's rotated cookie to fail with 401.
- The reuse test uses `jest.useRealTimers()` in `afterEach` to undo `freezeDate()`.
- `@types` and `@tests/*` are path aliases, while `jwt` is imported by relative path.
