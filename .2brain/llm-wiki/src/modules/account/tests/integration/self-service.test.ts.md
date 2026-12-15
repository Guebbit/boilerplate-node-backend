---
source: src/modules/account/tests/integration/self-service.test.ts
source_sha256: dc8eec87586262234613e5e7633bc734be454a6354b9624ae0f14779196dea35
context_sha256: 5d31e4b0a2b9f5e969ac0765250c56abc2d840ba7232a89fda929e92cf656a76
generated_at: 2026-12-14T11:34:46.040335+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/self-service.test.ts

## Purpose
Integration test suite for the account module's self-service surface: profile update, email change request/cancel, password change, session revocation and email verification. It runs at the service/repository layer against a real test DB, and its tests are grouped by the invariant each one defends. The module doc names these examples:
- A profile update can't touch role, state or password.
- A wrong current password returns 422, never 401, because a 401 would log out a valid session.
- Only the newest verification link works.

## Key elements
- **Port mocks**
  - `@infrastructure/observability/audit` is replaced through `auditPortMock()` from `@tests/ports`.
  - `@infrastructure/observability/analytics` keeps the real module but swaps `emitAnalyticsEvent` for `jest.fn()`.
- **Setup**: `setupTestDb()` and `afterEach(jest.restoreAllMocks)`.
- **Helpers**
  - `readTokens` is an alias for `tokenRowsOf`.
  - `sessionIdOfRow` maps a stored session row's `familyId` to a string, or `''` if the row is missing.
- **`describe('updateProfile')`** covers the following (the visible part of this block also holds the `requestEmailChange` tests):
  - Updating owned fields, where an absent field is left alone.
  - `imageUrl: null` unsets the avatar and thumbnail, then calls `imageStore.remove` once with the main URL after the save.
  - A deleted account gets 401, not 404.
  - `requestEmailChange` stores the new address as `pendingEmail` and leaves `email` and `verifiedAt` alone.
  - Requesting the current address (case-insensitive) gets 409 `EMAIL_ALREADY_CURRENT`, and any pending change survives.
  - Requesting the already-pending address gets 409 `EMAIL_CHANGE_ALREADY_PENDING`, and the mailed token is unchanged.
  - An address owned by another user, or pending for another user, gets 409 (`EMAIL_ALREADY_USED` in the first case).
- **`describe('cancelPendingEmailChange')`** covers the following:
  - It clears `pendingEmail`.
  - It does nothing when no change is pending.
  - It revokes the live `EMAIL_CHANGE_TOKEN_TYPE` token.
  - It emits `AUTH_EMAIL_CHANGE_CANCELED` only when a change was actually pending.
- The remaining groups (password change, sessions, verification) are in the part of the file not shown here.

## Relationships
- **Subject under test**: `accountService` and the token-type and throttle constants (`PASSWORD_RESET_TOKEN_TYPE`, `EMAIL_VERIFY_TOKEN_TYPE`, `EMAIL_CHANGE_TOKEN_TYPE`, `RESET_REQUEST_SECONDS`, `VERIFY_RESEND_SECONDS`) from `@modules/account/services`.
- **Other account services**: `findLiveToken` and `spendLiveToken` from `services/tokens`, and `confirmEmailChange` and `confirmEmailVerification` from `services/verification`. They are imported to drive the token and verification flows directly.
- **Account audit and analytics**: `accountAuditActions` (`../../audit`) and `accountAnalyticsEvents` (`../../analytics`) supply the event names asserted against the mocked ports.
- **Test factories**: `../factories` provides `ageTokenSend`, `plantSession`, `plantToken`, `sessionRowsOf` and `tokenRowsOf`. `@modules/users/tests/factories` provides `createUser`, `userRepository` and the password constants.
- **Infrastructure**
  - `withTransaction` from `@infrastructure/runtime/database`.
  - `hashToken` from `@infrastructure/security/hash-token`.
  - `imageStore` is spied on to check avatar file deletion.
  - `logger` is imported.
- **Access**: `accessService` from `@modules/access` and `DEPLOYMENT_TENANT_ID` from `@kernel/access/tenant`.
- **Shared test support**: `@tests/*` supplies `setupTestDb`, `testCallerContext`, `asSuccess`/`asReject`, `observePort`, `MISSING_ID`.

## Notes
- The audit port is replaced with `jest.mock`, not `jest.spyOn`. A CommonJS namespace import exposes a non-configurable getter that `spyOn` can't redefine under the swc transform in `jest.config.mutation.js` or in Stryker's sandbox. The analytics port is replaced for the same reason.
- `observePort` is used to assert on the mocked audit port.
- The 401 for a deleted account is intentional. The test comment says `openapi.yaml` declares no 404 on `PUT/PATCH /account`, and `isAuth` treats the same case as 401.
- Asserting `email` unchanged after an email-change request relies on the new address living only in `pendingEmail` until it is confirmed.
