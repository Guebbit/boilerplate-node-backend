---
source: tests/support/callers.ts
source_sha256: d7dfb8c28b078bfe28c708a38db7ff1ea94765fc80731ae11a6e6f5f11ddef7c
context_sha256: c49a6aa1e879f29aa166dabd0a210e5196a1258b5d53cfaaaf4b010ae6af1d7b
generated_at: 2026-12-24T04:33:08.713775+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/callers.ts

## Purpose
Test fixtures that build callers by **role** (manager, support, admin, customer, operator, etc.) rather than by flag. Role is what the authorization model decides from, so tests that name a role exercise the rule that actually separates actors. Roles are resolved through `@kernel/permissions` and the generated authorization-roles YAML, so a renamed preset fails here instead of in a distant integration test.

## Key elements
- `TEST_TENANT_ID` (`'default'`): the single tenant every fixture belongs to. Multi-tenant behaviour is left to the conformance suite.
- `identity` (private): filler identity fields (id, email, username, authTime, amr, consent flags). No authorization decision reads them.
- `asRole(role, id?)`: returns a full `AuthContext`. If `role` is an audience name (`customer`, `unverified`), the tenant role is `null`. Otherwise it is the staff role. Staff get `authenticatorArmed: true`. `verified` is true for every role except `unverified`.
- `asCustomer`, `asAdmin`, `asManager`: thin wrappers over `asRole` with default ids.
- `asOperator(id?)`: platform-scope operator (`roles.platform: 'operator'`, no tenant role). It is not a super-admin and holds no bare key. It is the counterpart to `asAdmin` in scope tests.
- `testCallerContext`: a `CallerContext` with an anonymous caller and `analyticsConsent: false`, for unit tests that call a service directly.
- `callerAs(role, id?)`: a tenant-scope `TenantCaller`, built with `callerInScope(asRole(...), 'tenant')`.
- `callerContextAs(role, id?)`: a `TenantCallerContext` wrapping `callerAs`, with consent off. Use it when a test needs a specific role, such as the granter in `assignRole`.
- `strangerCaller()`: an anonymous `Caller` (the `guest` role as the evaluator sees it).

## Relationships
- Imports `anonymousCaller`, `callerInScope` and `isAudienceName` from `src/kernel/permissions.ts`.
- Imports the `AuthContext`, `Caller`, `CallerContext`, `TenantCaller` and `TenantCallerContext` types from `@types`. These are defined in `src/types/auth-context.ts` and re-exported through `src/types/index.ts`.
- Used by the module integration tests (`notes` capabilities and service), the authorization contract test, the kernel fail-closed and furnished-scenario integration tests, and the unit tests for HTTP request, analytics, audit, forbidden, ability rows and access-query core.
- Sits next to `tests/support/http.ts` in the support folder.

## Notes
- Only `roles` and `tenantId` matter to authorization. The other `AuthContext` fields are filler.
- Staff roles must have an authenticator armed. Per the inline comment, without one the role grants nothing (`callerInScope`).
- A staff member is also a customer, because every persona except `unverified` has a verified address.
- `callerAs` is tenant-scope only. For a platform-scope caller, call `callerInScope(asOperator(), 'platform')` directly.
- `testCallerContext` is anonymous, so it cannot act as a granter for elevated-role operations. Use `callerContextAs` for those.
