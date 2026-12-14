---
source: tests/unit/kernel/authorizations.test.ts
source_sha256: 37748b5fae75879e82c50745bf5742dbf568c8c5fb9850d54e363fe6c75c84a9
context_sha256: 10071d5f758ce65c5ecce1a7e137408868b02995a99e0aebd020f245acc8c1a8
generated_at: 2026-12-14T09:16:00.829885+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/authorizations.test.ts

## Purpose
Unit tests for the authorization middlewares in `src/kernel/middlewares/authorizations.ts`. The file documents three guards with deliberately different failure modes: `getAuth` (optional identification), `isAuth` (required identification, fails closed with 401), and `requirePermission` (required elevation: 401 with no credentials, 403 for a caller lacking the key). The response layer is real, so asserted status codes match what clients receive. Only the audit sink and the JWT/DB boundaries are stubbed.

## Key elements
- **Audit mock**: `jest.mock` on `@infrastructure/observability/audit` replaces only `emitAuditEvent`. The real `buildAuditEvent` and `coreAuditActions` stay in place. `recordAudit` is rerouted through the mocked emitter. `recordAuditLine` is rerouted into the separate `mockLoggedAuditLine` spy, which records log-only lines with no stored row.
- **Resolver fakes**: `registerAuthResolver` is called with `fromBearer`, `fromCookie`, `watchCookie`, `cookieAuthenticates` and `clearDeadCookie`. These are backed by the mocks `fromAccessToken`, `fromRefreshToken`, `recheckFamily`, `clearDeadCookie` and the `cookieAuthenticates` flag. `registerCredentialResolver` fakes the `sk_...` API-key resolver via `fromBearerToken`. The `mockedVerifyAccessToken`, `mockedVerifyRefreshToken` and `mockedResolveCredential` aliases point at these.
- **Resolver contract in the fake**:
  - `{ miss }` means a bad token, which `requirePermissionViaCookie` turns into 401.
  - `{ ok: undefined }` means a valid token that names nobody, which becomes 403.
  - A rejection is a fault and goes to `next(error)`.
- **`ADMIN_ONLY_ACTION` / `ADMIN_ONLY_SUBJECT`**: the `['admin', 'Note']` key that only `admin` holds.
- **Request builders**:
  - `makeRequest` takes an optional Authorization header and auth context. It sets `caller` via `callerInScope(..., 'tenant')` and `sessionVia`.
  - `makeCookieRequest` carries a `__Host-session` cookie.
  - `makeCredentialRequest` sets `caller` and `credentialId` with no `authContext`.
- **Helpers**:
  - `runNoteStaffGuard` runs `requirePermission('display', 'Note')`.
  - `runUntilNext` resolves once an async middleware calls `next`.
  - `runUntilRefused` resolves once the response `json` is called, for refused `sk_` keys.
  - `staleRequest` builds a session authenticated 999 seconds ago.
  - `nowSeconds` returns epoch seconds, matching the JWT `auth_time` claim.
  - `makeStepUpResponseStub` aliases `makeResponseStub`.
- **Suites visible**: `getTokenBearer` (prefix stripping, case-insensitive scheme, rejection of other schemes or malformed headers) and the start of `getAuth` (no token means `next()` once, no `authContext`, and the verifier is never called). The imports also cover `isAuth`, `isAuthOrCredential`, `requirePermissionViaCookie`, `requireSessionViaCookie`, `stillHoldsRuleViaCookie`, `stillSignedInViaCookie`, `requireFreshAuth` and `requireFreshAuthWhen`.

## Relationships
- **`src/kernel/middlewares/authorizations.ts`**: the module under test.
- **`src/kernel/authentication.ts`**: supplies `registerAuthResolver` and `registerCredentialResolver`. The tests use these to inject fake resolvers in place of the real `account` and `api-keys` modules.
- **`src/kernel/permissions.ts`**: `callerInScope` builds the `caller` on request stubs.
- **`src/infrastructure/observability/audit.ts`**: partially mocked. `emitAuditEvent` and `coreAuditActions` are imported for assertions.
- **`src/infrastructure/observability/security-events.ts`**: `securityEventsTotal` and `staleCredentialsTotal` are imported.
- **`src/types/auth-context.ts` / `src/types/index.ts`**: provide the `AuthContext` and `Caller` types.
- **`tests/support/*`**:
  - `stub.ts` provides `asStub`.
  - `clock.ts` provides `freezeDate`.
  - `express.ts` provides `makeResponseStub`.
  - `callers.ts` provides `asCustomer`, `asAdmin` and `asManager`.

## Notes
- `getAuth` must call `next()` exactly once on every path, or the request hangs.
- The audit mock reroutes `recordAudit` and `recordAuditLine` because the real ones close over their own module's `emitAuditEvent`, which the override cannot reach.
- `makeRequest` sets both `authContext` and `caller`. A stub with only the session would let a guard pass while attributing denials to nobody.
- The file declares `// requires-module: notes`.
- Failure bodies stay generic, and the refusal reason is recorded only in the audit trail.
- A bad bearer is refused 401 (RFC 6750 §3.1), unless the operation takes no sign-in.
