---
source: src/modules/account/tests/integration/revocation-causes.test.ts
source_sha256: 89e87f340371c77c3f5b6c41f7c96631a4311fe5d00ff89886443fefbb4591d6
context_sha256: 531f86e8b9b5dcf9af643a9c46ee6ffb995ce71e3eac6716ff060b1bb09f5d65
generated_at: 2026-12-14T11:34:34.752389+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/revocation-causes.test.ts

## Purpose
Integration test that fires every `RevocationCause` through its real HTTP/service entry point and checks the outcome. The outcome is a victim device's bearer stops working, the caller keeps 0 or 1 session, pending verify links are purged or kept, and an `account.sessions_revoked` outbox event is written or not. The expected behavior is hand-written in this file instead of read from the `REVOCATION` table, so a wrong row in that table fails the test. A cause added without a row here does not compile.

## Key elements
- `MODES` / `sessionMode`: the suite runs under both `jwt` and `cookie` session modes via `describe.each`. `sessionMode` is a module-level variable set per case, and `loginAs` reads it.
- `loginAs(email)`: logs in through `POST /account/login` and returns a bearer header plus the refresh cookie. The cookie is only set in `jwt` mode. In `cookie` mode it sends `transport: 'bearer'`.
- `Scenario` / `Trigger`: a trigger builds a scenario holding `userId`, a `victim` bearer, and a `fire()` function.
- `accountWithVictim(email)`: creates a verified user, plants a pending `verify` token, and logs in a victim device.
- `via*` triggers (`viaPasswordChange`, `viaPasswordReset`, `viaLogoutAll`, `viaEmailConfirm`, `viaEmailUndo`, `viaTwoFactorConfirm`, `viaBan`, `viaDeletion`, `viaRefreshReuse`): one per cause, each using the real door. `viaBan` uses an admin deactivating the user. `viaRefreshReuse` replays a superseded refresh token past the grace window and expects `TokenReuseError`.
- `TRIGGERS`: `Record<RevocationCause, Trigger>`, so it is exhaustive at compile time.
- `EXPECTED`: `Record<RevocationCause, { pending, announce, callerKeeps }>`, the hand-written expectations per cause.
- `works(bearer)`: true if `GET /account` returns 200 for that bearer.
- `JWT_ONLY`: causes skipped in `cookie` mode. Only `refresh-reuse` is in it.
- The `describe.each` loops produce one test per mode and cause. Each test asserts these four things:
  - The victim bearer is dead.
  - The count of `sessionRowsOf` is 1 or 0.
  - A `verify` token survives only if `!pending`.
  - The `account.sessions_revoked` outbox events equal `[{ userId, reason: cause }]` if `announce` is set, and `[]` otherwise.

## Relationships
- `src/modules/account/domain/revocation.ts`: supplies the `RevocationCause` type that keys `TRIGGERS` and `EXPECTED`.
- `src/modules/account/session/jwt.ts`: `startSession`, `rotateRefreshToken` and `TokenReuseError` are used directly by the refresh-reuse trigger.
- `src/kernel/outbox.ts`: `outboxEventModel` is queried for announcements, and `settleOutboxNudges` is awaited after firing.
- `src/modules/account/tests/factories.ts`: `plantToken`, `sessionRowsOf` and `tokenTypesOf` seed and inspect token and session state.
- `src/modules/users/tests/factories.ts`: `createUser`, `userRepository` and the password constants `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD` are imported from it.
- `src/modules/users/repository.ts`: the `userRepository` used for `updateMany` calls (setting `pendingEmail` and `previousEmail`) is a user repository; this file imports it via the users test factories.
- `tests/support/api.ts`, `tests/support/http.ts`, `tests/support/setup-test-db.ts`, `tests/support/environment.ts`, `tests/support/totp.ts`, `tests/support/cookies.ts`: provide the HTTP client and `authenticateAs`, DB setup, env control, 2FA codes (`codeFor`) and cookie parsing (`cookieHeader`).
- `src/modules/account/tests/unit/family-liveness.test.ts` is a graph neighbor, but this file shows no direct interaction with it.

## Notes
- `beforeEach` sets `NODE_MAIL_TRANSPORT=outbox`, a 1 ms rotation grace and a 600000 ms reuse window. Each mode block also sets `NODE_SESSION_MODE`.
- Each test sleeps 1100 ms (`PAST_THE_SECOND_MS`) before firing so tokens minted earlier fall before the revocation epoch, which is set at one-second granularity. The refresh-reuse trigger additionally sleeps 20 ms to get past the grace window.
- Expectations are annotated as following `docs/modules/account-sessions.md#revocation`.
