---
source: tests/unit/kernel/authorizations.test.ts
source_sha256: e7e1cfe218ba30fe639517aa144f565e2bafbee958b5dd8e87a4d2f79f195838
context_sha256: 10071d5f758ce65c5ecce1a7e137408868b02995a99e0aebd020f245acc8c1a8
generated_at: 2026-12-14T14:00:13.228901+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/authorizations.test.ts

## Purpose
Unit tests for the authorization middlewares in `src/kernel/middlewares/authorizations.ts`. The file checks that `getAuth`, `isAuth` and `requirePermission` fail in different ways on purpose. `getAuth` is optional identification, `isAuth` is required identification, and `requirePermission` is required elevation. The response layer is real, so the asserted status codes are the ones a client would get. Only the audit sink and the token and credential resolvers are stubbed.

## Key elements
- **Imported middlewares under test:** `getTokenBearer`, `getAuth`, `isAuth`, `isAuthOrCredential`, `requirePermission`, `requirePermissionViaCookie`, `requireSessionViaCookie`, `stillHoldsRuleViaCookie`, `stillSignedInViaCookie`, `requireFreshAuth` and `requireFreshAuthWhen`.
- **Failure modes documented in the header:**
  - `getAuth` treats a missing credential as anonymous.
  - `getAuth` refuses a bad bearer with 401, unless the operation takes no sign-in.
  - `getAuth` sends a rejecting resolver to `next(error)`.
  - `getAuth` must call `next()` exactly once on every path.
  - `isAuth` fails closed with 401.
  - `requirePermission` returns 401 when there are no credentials and 403 for a caller without the key. Both bodies are generic, and the reason goes only to the audit trail.
- **Audit mock:** `jest.mock` of `@infrastructure/observability/audit` replaces only `emitAuditEvent`. `buildAuditEvent` and `coreAuditActions` stay real. `recordAudit` is rerouted to the mocked `emitAuditEvent`. `recordAuditLine` is rerouted to the separate `mockLoggedAuditLine` spy for log-only lines that have no stored row.
- **Resolver fakes:**
  - `registerAuthResolver` is given `fromBearer`, `fromCookie`, `watchCookie`, `cookieAuthenticates` and `clearDeadCookie`. They are backed by the `fromAccessToken`, `fromRefreshToken`, `recheckFamily` and `clearDeadCookie` jest mocks.
  - `cookieAuthenticates` reads a mutable `cookieAuthenticates` flag.
  - `registerCredentialResolver` fakes the `sk_...` API-key resolver through `fromBearerToken`.
  - The resolvers' contract is that `{ miss }` means a bad token, `{ ok: undefined }` means a valid token that names nobody, and a rejection is a fault.
  - `mockedVerifyAccessToken`, `mockedVerifyRefreshToken` and `mockedResolveCredential` are aliases for these mocks.
- **`ADMIN_ONLY_ACTION` / `ADMIN_ONLY_SUBJECT`:** `['delete', 'ApiKey']`, a key only `admin` holds, used as the stand-in elevated permission.
- **Request and response builders:**
  - `makeRequest` builds a request with an optional `Authorization` header and `authContext`. It sets `sessionVia` and `caller` the way `getAuth` does, with `caller` derived via `callerInScope(..., 'tenant')`.
  - `makeCookieRequest` carries a `__Host-session` cookie.
  - `makeCredentialRequest` carries `caller` and `credentialId` with no `authContext`.
  - `makeStepUpResponseStub` is an alias of `makeResponseStub`.
  - `staleRequest` builds a session whose `authTime` is 999 seconds old.
  - `nowSeconds` returns epoch seconds, matching the JWT `auth_time` claim.
- **Run helpers:**
  - `runUntilNext` awaits the async middleware's `next()`.
  - `runUntilRefused` awaits the 401 `json` response for an unresolved `sk_` token.
  - `runLocalesStaffGuard` runs `requirePermission('display', 'Locale')` for a given `AuthContext`.
- **Test suites visible:** `getTokenBearer` and `getAuth`. `getTokenBearer` covers prefix stripping, a missing header, a scheme with no token, a case-insensitive scheme, and rejection of other schemes and malformed values. `getAuth` begins with the no-token case, where `next` is called once, `authContext` stays unset and the JWT boundary is never reached.

## Relationships
- **`src/kernel/middlewares/authorizations.ts`:** the module under test.
- **`src/kernel/authentication.ts`:** supplies `registerAuthResolver` and `registerCredentialResolver`. The tests register fakes there instead of hitting real JWT or database code.
- **`src/infrastructure/observability/audit.ts`:** partially mocked, as described above. It provides `emitAuditEvent`, `coreAuditActions` and the real `buildAuditEvent`.
- **`src/infrastructure/observability/security-events.ts`:** imported for the `securityEventsTotal` and `staleCredentialsTotal` metrics.
- **`src/kernel/permissions.ts`:** `callerInScope` builds the `caller` on request stubs.
- **`src/types/auth-context.ts` and `src/types/index.ts`:** supply the `AuthContext` and `Caller` types.
- **`tests/support/callers.ts`:** `asCustomer` and `asAdmin` provide caller fixtures.
- **`tests/support/clock.ts`:** `freezeDate`.
- **`tests/support/express.ts`:** `makeResponseStub`.
- **`tests/support/stub.ts`:** `asStub`.

## Notes
- The file declares `// requires-module: users, observability, locales, api-keys`.
- `recordAudit` and `recordAuditLine` are rerouted because the real ones close over their own module's `emitAuditEvent`, which the override would not reach. Without the rerouting, refusals audited by the middleware would go unseen by the mock.
- Request stubs set both `authContext` and `caller` on purpose. A stub with only the session would let a guard pass while every denial in the audit trail was attributed to nobody.
- Several aliases are kept for the cases (`mockedVerifyAccessToken`, `mockedResolveCredential`, `makeStepUpResponseStub`), so test bodies may use either name.
