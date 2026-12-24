---
source: tests/unit/kernel/authorizations.test.ts
source_sha256: b335511ba6e6889ced3aac8464a14cf2469e6de60b631d34e4dc2d3cf027d936
context_sha256: 10071d5f758ce65c5ecce1a7e137408868b02995a99e0aebd020f245acc8c1a8
generated_at: 2026-12-24T23:42:56.809781+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/authorizations.test.ts

## Purpose
Unit tests for the authorization middlewares in `src/kernel/middlewares/authorizations.ts`. The file documents three middlewares whose failure modes differ on purpose:

- **`getAuth`** identifies optionally. A missing credential means anonymous. A bad bearer is refused with 401 (RFC 6750 §3.1), unless the operation takes no sign-in. A resolver that rejects is treated as a fault and goes to `next(error)`. It must call `next()` exactly once on every path.
- **`isAuth`** requires identification and fails closed with 401.
- **`requirePermission`** requires elevation and fails closed. It returns 401 when there are no credentials and 403 when the caller lacks the key. Response bodies stay generic, and the reason goes only to the audit trail.

The response layer is real, so the asserted status codes match what a client receives. Only the audit sink and the JWT/DB boundaries are stubbed.

## Key elements
- **Imports under test:** `getTokenBearer`, `getAuth`, `isAuth`, `isAuthOrCredential`, `isAuthOrOwnerToken`, `requirePermission`, `requirePermissionViaCookie`, `requireSessionViaCookie`, `stillHoldsRuleViaCookie`, `stillSignedInViaCookie`, `requireFreshAuth` and `requireFreshAuthWhen`.
- **`jest.mock` of the audit module:** Only the sink is replaced.
  - `buildAuditEvent` and `coreAuditActions` stay real.
  - `emitAuditEvent` is a `jest.fn`.
  - `recordAudit` is rerouted to the mocked `emitAuditEvent`. This is needed because the real `recordAudit` closes over its own module's emitter.
  - `recordAuditLine` is rerouted to `mockLoggedAuditLine`, which captures log-only refusals that have no stored row.
- **`jest.mock` of the rate limiter (`apiKeyLimiter`):** It records `credentialId` and `credentialKind` into `mockLimiterSaw`, then calls `next()`.
- **`jest.mock` of `@kernel/permissions`:** `assertDeclared` is overridden at mount time only.
  - `read:Translation` is declared as a `platform` scope rule.
  - `update:Translation` is declared with a `critical` `stepUp`.
  - Who actually holds each rule is still the real rules' answer.
- **Resolver fakes:**
  - `registerAuthResolver` is wired to `fromAccessToken`, `fromRefreshToken`, `recheckFamily`, `clearDeadCookie` and the `cookieAuthenticates` flag.
  - `registerCredentialResolver` is wired for `api_key` (`fromBearerToken`) and `personal_token` (`fromPersonalToken`).
  - The resolver contract is: `{ miss }` means a bad token, `{ ok: undefined }` means a valid token that names nobody, and a rejection means a fault.
  - Aliases are kept for the cases: `mockedVerifyAccessToken`, `mockedVerifyRefreshToken`, `mockedResolveCredential` and `mockedEmitAuditEvent`.
- **`ADMIN_ONLY_ACTION` / `ADMIN_ONLY_SUBJECT`:** `['updateAll', 'Note']`, a key only `admin` holds. It stands in for "the elevated permission".
- **Request builders:**
  - `makeRequest` builds an Express request stub with an optional `Authorization` header, `authContext` and `kind`. It sets `sessionVia`, `credentialKind`, and `caller` (derived via `callerInScope(..., 'tenant')`).
  - `makeCookieRequest` carries a `__Host-session` cookie.
  - `makeCredentialRequest` carries a resolved `sk_...` credential with `caller` and `credentialId` but no `authContext`.
  - `staleRequest` is a session whose `authTime` is 999 seconds old.
- **Helpers:**
  - `runNoteStaffGuard` runs `requirePermission('readAll', 'Note')` for a given `AuthContext`.
  - `nowSeconds` returns epoch seconds, matching the JWT `auth_time` claim.
  - `makeStepUpResponseStub` aliases `makeResponseStub`.
  - `runUntilNext` runs an async middleware and resolves once it calls `next()`.

## Relationships
- **`src/kernel/middlewares/authorizations.ts`:** The subject under test.
- **`src/kernel/authentication.ts`:** Supplies `registerAuthResolver` and `registerCredentialResolver`, which the file uses to install fake resolvers in place of the `account` module's boot-time implementation.
- **`src/kernel/permissions.ts`:** Partially mocked through `assertDeclared`. Real `callerInScope` and `ruleId` are used.
- **`src/infrastructure/observability/audit.ts`:** Partially mocked. `emitAuditEvent`, `recordAudit` and `recordAuditLine` are replaced. `buildAuditEvent` and `coreAuditActions` stay real.
- **`src/infrastructure/observability/security-events.ts`:** Imports `securityEventsTotal` and `staleCredentialsTotal`, presumably for metric assertions.
- **`src/types/auth-context.ts` and `src/types/index.ts`:** Provide the `AuthContext`, `Caller` and `CredentialKind` types, imported via `@types`.
- **`tests/support/callers.ts`:** `asCustomer`, `asAdmin` and `asManager` build callers.
- **`tests/support/clock.ts`:** `freezeDate` is imported.
- **`tests/support/express.ts`:** `makeResponseStub` provides the response stub.
- **`tests/support/stub.ts`:** `asStub` casts partial objects to full types.

## Notes
- The first line is a `// requires-module: notes` marker.
- `jest.mock` factories are hoisted. The resolvers are registered at module load, and the shared `jest.fn` fakes are driven per case.
- The `makeRequest` stub sets both `authContext` and `caller` on purpose. A stub with only one would let a guard pass while the audit trail attributed denials to nobody.
- `cookieAuthenticates` is a mutable module-level flag that toggles whether the session cookie authenticates ordinary routes (`cookie` mode).
