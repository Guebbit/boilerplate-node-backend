---
source: src/modules/account/tests/integration/session-family.test.ts
source_sha256: 1b3b4a50f571afaffc39917d2d6e503dd904c6fe89b453c24538999824eabd3b
context_sha256: e34ecc61474fdbf6c0e5771f44b714ba9a2fa447db6244ce8e4678d2263b9b69
generated_at: 2026-12-14T11:35:53.844421+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/session-family.test.ts

## Purpose
Integration tests verifying that a session keeps a single stable id across refresh-token rotation. Each refresh mints a new token row, so an id derived from the row would go stale and "log out that device" would revoke a dead predecessor, report success, and leave the device signed in. The file also checks that reuse detection revokes the whole session family.

## Key elements
- `setupTestDb()` and a `beforeEach` that sets `NODE_MAIL_TRANSPORT` to `outbox`.
- `loginAs(email)`: POSTs `/account/login` with `PLAIN_PASSWORD`. It returns a `bearer` header value and a `cookie` (the `__Host-session` refresh cookie as a `Cookie` header).
- `refresh(cookie)`: POSTs `/account/refresh` with the given cookie.
- `sessionIds(bearer)`: GETs `/account/sessions` and returns the sorted list of session ids.
- `describe('a session id across a refresh rotation')`:
  - Checks that the listed id is identical before and after a refresh (200 response, exactly one session).
  - Reads another device's id, lets that device rotate, then revokes by the earlier id with `DELETE /account/sessions/:id`. The delete returns 204, the rotated cookie then gets 401 on refresh, and the revoking device's own cookie still refreshes with 200.
- `describe('reuse detection with a session family')`:
  - Sets `NODE_TOKEN_ROTATION_GRACE_MS=1000` and `NODE_TOKEN_REUSE_WINDOW_MS=600000` through `withEnvironmentOverrides`, and freezes the clock.
  - Calls `startSession` and `rotateRefreshToken` directly, then advances time by 5000 ms.
  - Replaying the superseded token throws `TokenReuseError`, and the rotated successor token is then also rejected.
  - `afterEach` restores real timers.

## Relationships
- `src/modules/account/session/jwt.ts`: provides `startSession`, `rotateRefreshToken` and `TokenReuseError`, which the reuse test calls directly.
- `src/modules/users/tests/factories.ts`: provides `createUser` and `PLAIN_PASSWORD`.
- `src/types/index.ts`: provides `RememberTier`, used when starting a session.
- `tests/support/http.ts` (`api`): the HTTP client used for the account endpoints.
- `tests/support/setup-test-db.ts`: database setup.
- `tests/support/environment.ts`: `setEnvironment` and `withEnvironmentOverrides`.
- `tests/support/cookies.ts`: `cookieHeader`, which extracts the `__Host-session` cookie from a response.
- `tests/support/clock.ts`: `freezeDate` and `advanceDate`.
- `tests/support/api.ts` is a graph neighbor, but the file imports `api` from `@tests/http`.

## Notes
- The revoke test deliberately reads the target id before the other device rotates. The id must still identify that device afterwards.
- The reuse test calls the JWT functions directly, bypassing HTTP. It uses a 5 s advance against a 1 s grace window to make the replay count as theft.
- The final assertion only requires that the successor's rotation throws. It doesn't check the error type.
