---
source: src/modules/account/tests/integration/self-service.test.ts
source_sha256: 0b0624bd160c5fe10e75c318c2bd29da931e05487aabf4b314a0b350a6b8b799
context_sha256: 5d31e4b0a2b9f5e969ac0765250c56abc2d840ba7232a89fda929e92cf656a76
generated_at: 2026-12-25T00:08:57.140310+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/self-service.test.ts

## Purpose
Integration tests for the account module's self-service surface (profile update, password change, session revocation, email verification and email change). They run at the service/repository layer against a real test database. Tests are grouped by the invariant each defends. Examples: a profile update can't touch role, state or password. A wrong current password is a 422, never a 401, which would log out a valid session. At most one verification link works, always the newest.

## Key elements
- **Mocked ports**: `@infrastructure/observability/audit` is replaced via `auditPortMock()` from `@tests/ports`, not `jest.spyOn`. `@infrastructure/observability/analytics` is replaced with `emitAnalyticsEvent: jest.fn()` and the real exports are otherwise kept.
- **`setupTestDb()`** and **`afterEach(jest.restoreAllMocks)`**: set up database state and reset mocks.
- **`readTokens`**: alias for `tokenRowsOf`, which reads the one-time token rows an account holds.
- **`sessionIdOfRow`**: converts a stored session row's `familyId` to a string, or `''` if no row was found. It is used to revoke sessions.
- **`describe('updateProfile')`** (visible part):
  - Updates owned fields. Absent fields are left untouched.
  - `imageUrl: null` unsets the avatar and thumbnail, then calls `imageStore.remove` once with the main URL.
  - Returns 401, not 404, for a deleted account.
  - Covers `requestEmailChange`:
    - The new address is held as `pendingEmail`. `email` and `verifiedAt` are unchanged.
    - Returns 409 `EMAIL_ALREADY_CURRENT` for the current address, including a different case. This does not cancel an existing pending change.
    - Returns 409 `EMAIL_CHANGE_ALREADY_PENDING` for the pending address. The already-mailed token stays unchanged.
    - Returns 409 `EMAIL_ALREADY_USED` when the address belongs to another user, or is another user's `pendingEmail`.
- **`describe('cancelPendingEmailChange')`**:
  - Clears `pendingEmail`.
  - Is a no-op when nothing is pending.
  - Revokes the live `EMAIL_CHANGE_TOKEN_TYPE` token.
  - Audits `AUTH_EMAIL_CHANGE_CANCELED` only when a change was actually pending.
- The imports also cover password reset and verification tokens, `confirmEmailChange`, `confirmEmailVerification`, `findLiveToken`/`spendLiveToken`, `accessService`, `withTransaction` and `logger`. The rest of the file is not shown here.

## Relationships
- **`src/modules/account/services/index.ts`** (`accountService`, token type and timing constants): the system under test.
- **`src/modules/account/services/tokens.ts`** and **`src/modules/account/services/verification.ts`**: imported directly for token lookup and spending (`findLiveToken`, `spendLiveToken`) and the confirmation flows (`confirmEmailChange`, `confirmEmailVerification`).
- **`src/modules/account/tests/factories.ts`** (`ageTokenSend`, `plantSession`, `plantToken`, `sessionRowsOf`, `tokenRowsOf`): seed and inspect session and token rows. User factories come from `@modules/users/tests/factories`.
- **`src/modules/account/audit.ts`** / **`src/modules/account/analytics.ts`** (`accountAuditActions`, `accountAnalyticsEvents`): the expected action and event names. They are asserted against the mocked ports `src/infrastructure/observability/audit.ts` and `src/infrastructure/observability/analytics/index.ts`.
- **`src/infrastructure/security/hash-token.ts`**: `hashToken` is used to compare or plant stored token hashes.
- **`src/infrastructure/adapters/image-store.ts`**: `imageStore` is spied on (its `remove` method) for avatar deletion. **`src/infrastructure/adapters/logger.ts`** is imported for log assertions.
- **`src/infrastructure/runtime/database.ts`**: `withTransaction` is used for transactional setup or checks.
- **`src/modules/access/index.ts`** (`accessService`) and **`src/kernel/access/tenant.ts`** (`DEPLOYMENT_TENANT_ID`): used for access and tenant context in session-related tests.

## Notes
- The audit and analytics ports are replaced with `jest.mock`, because `jest.spyOn` can't redefine the non-configurable getter of a CommonJS namespace import. That fails under the swc mutation config and in Stryker's sandbox.
- Email change keeps `email` and `verifiedAt` unchanged until confirmation. The new address lives in `pendingEmail`.
- A deleted account yields 401 because `openapi.yaml` declares no 404 for `PUT/PATCH /account`.
