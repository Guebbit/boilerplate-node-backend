---
source: src/modules/api-keys/tests/integration/revoked-by-account.test.ts
source_sha256: 7e1b7e23d428a774cc5fe94087de8631adae758047c59655c0d613f6636d7c36
context_sha256: 267ccc39f9a1e526be4f933e8475f4f14f3dd0a86661f672c197c08d40ae952f
generated_at: 2026-12-14T11:48:06.536670+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/tests/integration/revoked-by-account.test.ts

## Purpose
Integration test that proves the `account` module actually emits `account.sessions_revoked` where the session epoch moves, and that the `api-keys` module reacts by ending the keys a person minted. It drives real HTTP flows (logout everywhere, password reset, email-change undo) and checks the key's credential disappears. The event-handling logic itself is covered separately in `api-keys.contract.test.ts`.

## Key elements
- `setupTestDb()` and `apiKeysModule.onRegistered?.()`: set up the test DB and install the credential resolver, as a real boot does once the module is enabled.
- `beforeEach`: sets `NODE_MAIL_TRANSPORT='log'` and `NODE_CORS_ORIGIN` to the `FRONTEND` origin (`https://app.example`).
- `adminWithKey()`: helper that creates a verified admin user, builds a `TenantCallerContext` (deployment tenant, admin permissions), mints a key named `ci` with `read:WebhookSubscription` that expires in 7 days, and logs in over HTTP. It returns `{ user, bearer, secret }`.
- Suite "keys end with the sessions that may be compromised":
  - `DELETE /account/sessions` (logout everywhere) revokes the keys.
  - A completed password reset (`/account/password/reset/confirm`) revokes them.
  - Reporting an email change as not theirs (`/account/email-change/undo`) revokes them.
  - A replayed refresh token returns 401 and clears all session rows, but the keys survive.
  - An ordinary password change (`POST /account/password`) leaves the keys alone.
- Suite "keys wait out a scheduled account deletion": `DELETE /account` returns 202 and the key becomes unresolvable. `resolveCredential` returns `{ miss: 'suspended' }`, so it is suspended, not revoked. After `/account/restore` with a planted token, the key works again.

## Relationships
- Uses `mint` from `modules/api-keys/services/api-keys` and `apiKeysModule` from `modules/api-keys/module`.
- Uses `resolveCredential` from `kernel/authentication` to check the suspended state.
- Uses `settleOutboxNudges` from `kernel/outbox` so the outbox relay delivers the event before assertions run.
- Uses `DEPLOYMENT_TENANT_ID` (`kernel/access/tenant`), `permissionsOfRole` (`kernel/permissions`) and `TenantCallerContext` (`@types`) to build the minting caller.
- Uses `createUser`, `userRepository`, `PLAIN_PASSWORD` and `REPLACEMENT_PASSWORD` from `modules/users/tests/factories`. It uses `plantToken` and `sessionRowsOf` from `modules/account/tests/factories`.
- Uses `api`, `cookieHeader`, `credentialOf` and `setEnvironment` from the `tests/support` helpers (imported through the `@tests/*` aliases).

## Notes
- Each assertion that depends on the event calls `settleOutboxNudges()` first, because the event travels through the outbox.
- Keys are tied to a deliberate act, not to a browser. A refresh-token replay signs out every device but does not revoke keys, since a stolen refresh token doesn't show the key was seen.
- The replay test sets `NODE_TOKEN_ROTATION_GRACE_MS` to `'0'` so the swapped-away token reads as theft, not as a second tab.
- `credentialOf(secret)` returning `undefined` is the signal that a key is unusable. Only the account-deletion test distinguishes suspended from revoked, using `resolveCredential`.
- `FRONTEND` is declared after the `beforeEach` that references it. This works because the callback runs later.
