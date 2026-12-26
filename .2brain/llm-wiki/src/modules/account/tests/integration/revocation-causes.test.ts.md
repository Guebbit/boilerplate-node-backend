---
source: src/modules/account/tests/integration/revocation-causes.test.ts
source_sha256: b252b14a8483c422991661880ee741472ee6b53bec4720863a8052753901f5c6
context_sha256: 531f86e8b9b5dcf9af643a9c46ee6ffb995ce71e3eac6716ff060b1bb09f5d65
generated_at: 2026-12-25T00:08:38.946588+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/revocation-causes.test.ts

## Purpose
Integration test that fires every `RevocationCause` through its real HTTP (or token-level) entry point and checks what session revocation does. Expected behavior per cause is written out in this file rather than read from the `REVOCATION` table, so a wrong row in that table fails the test. The `Record<RevocationCause, …>` typing means a cause added to the domain without a row here does not compile.

## Key elements
- `MODES` / `sessionMode`: the two session modes (`jwt`, `cookie`). The test runs under each, and `sessionMode` is set per case by the `describe.each`.
- `loginAs(email)`: logs in via `POST /account/login` and returns a `bearer` header plus, in `jwt` mode, the refresh cookie as a `Cookie` header. In `cookie` mode it logs in with `transport: 'bearer'`.
- `Scenario` / `Trigger`: a trigger builds an account and returns `{ userId, victim, fire }`. `victim` is a bearer from another device, and `fire` fires the cause.
- `accountWithVictim(email)`: creates a verified user, plants a pending `verify` token, and logs in a victim device.
- `via*` triggers, one per cause:
  - `viaPasswordChange`: `POST /account/password`.
  - `viaPasswordReset`: `POST /account/password/reset/confirm`.
  - `viaLogoutAll`: `DELETE /account/sessions`.
  - `viaEmailConfirm`: `POST /account/email-change/confirm`.
  - `viaEmailUndo`: `POST /account/email-change/undo`.
  - `viaTwoFactorConfirm`: TOTP setup, then `POST /account/2fa/methods/totp/confirm`.
  - `viaBan`: an admin calls `POST /users/:id/deactivate`.
  - `viaDeletion`: `DELETE /account`.
  - `viaRefreshReuse`: replays a superseded refresh token through `rotateRefreshToken` and expects `TokenReuseError`.
- `TRIGGERS`: `Record<RevocationCause, Trigger>` mapping each cause to its trigger.
- `EXPECTED`: per-cause `{ pending, announce, callerKeeps }`.
  - `pending`: pending links are purged.
  - `announce`: an `account.sessions_revoked` outbox event is written.
  - `callerKeeps`: the caller keeps exactly one live session.
- `works(bearer)`: true if `GET /account` returns 200 for that bearer.
- `JWT_ONLY`: causes skipped in `cookie` mode (`refresh-reuse`).
- The `describe.each` blocks: for each mode and cause, fire the trigger, call `settleOutboxNudges()`, then assert:
  - the victim bearer no longer works;
  - `sessionRowsOf` has 1 or 0 rows, depending on `callerKeeps`;
  - the `verify` token remains only if `pending` is false;
  - the outbox events match `announce`, with payload `{ userId, reason: cause, endedAt … }`. The visible content ends partway through this assertion, which compares against the user's stored credentials.

## Relationships
- `src/kernel/outbox.ts`: provides `outboxEventModel`, queried for `account.sessions_revoked` events, and `settleOutboxNudges`.
- `src/modules/account/domain/revocation.ts`: provides the `RevocationCause` type that keys `TRIGGERS` and `EXPECTED`.
- `src/modules/account/session/jwt.ts`: `startSession`, `rotateRefreshToken` and `TokenReuseError` drive the refresh-reuse case directly.
- `src/modules/account/tests/factories.ts`: `plantToken`, `sessionRowsOf` and `tokenTypesOf` seed and inspect token and session rows.
- `src/modules/users/tests/factories.ts`: `createUser`, `userRepository`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD`.
- `src/modules/users/repository.ts`: reached through `userRepository`, which sets `pendingEmail` / `previousEmail` and reads the user's credentials.
- `tests/support/api.ts`, `tests/support/http.ts`, `tests/support/setup-test-db.ts`, `tests/support/environment.ts`, `tests/support/totp.ts`, `tests/support/cookies.ts`: supply `api` and `authenticateAs`, `setupTestDb`, `setEnvironment`, `codeFor` (TOTP) and `cookieHeader`.
- `src/modules/account/tests/unit/family-liveness.test.ts` is a unit-level sibling in the dependency graph. No direct interaction is visible in this file.

## Notes
- `beforeEach` sets `NODE_MAIL_TRANSPORT=outbox`, `NODE_TOKEN_ROTATION_GRACE_MS=1` and `NODE_TOKEN_REUSE_WINDOW_MS=600000`. Each mode block also sets `NODE_SESSION_MODE`.
- The refresh-reuse trigger sleeps 20 ms so the replay falls outside the 1 ms grace window and counts as theft.
- The `EXPECTED` doc comment points to `docs/modules/account-sessions.md#revocation` as the source of the rules.
