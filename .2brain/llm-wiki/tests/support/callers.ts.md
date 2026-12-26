---
source: tests/support/callers.ts
source_sha256: a956820551a2598f45b183c1d9add9cbbb142c9785b7f7e1ec22c00000483fb6
context_sha256: ade582ac812ec42be847a4f381eb48872a85808a6ed03463d8f7d91909980939
generated_at: 2026-12-25T00:50:32.225441+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/callers.ts

## Purpose
Test fixtures that build the actors a test acts as, by role rather than by flag. Services take a full `AuthContext`, so each factory returns one. Only `roles` and `tenantId` feed authorization decisions, and the identity fields are filler. Role names come from `shared/rules/authorization-roles.generated.yaml`, so a role renamed there fails here instead of deep inside a route's integration test.

## Key elements
- `TEST_TENANT_ID` (`'default'`): the single tenant every fixture belongs to. Multi-tenant behaviour is left to the conformance suite.
- `asRole(role, id?)`: builds a tenant-scoped `AuthContext` for a staff role or an audience (`customer`, `unverified`).
  - Audiences get `roles.tenant = null`.
  - Non-audience roles get `authenticatorArmed: true`.
  - `verified` is true for everyone except `unverified`.
- `asCustomer`, `asAdmin`, `asManager`: thin wrappers over `asRole` with default ids (`test-customer`, `test-admin`, `test-manager`).
- `asOperator`: a platform-level operator (`roles.platform = 'operator'`, no tenant role). It is not a super-admin and holds no bare key. It is the counterpart to `asAdmin` in scope tests.
- `testCallerContext`: a `CallerContext` with an anonymous caller and `analyticsConsent: false`, for unit tests that call a service directly.
- `sessionCallerContext`: `testCallerContext` plus `sessionEpoch: 0`, for credential writes that apply only under the account's session epoch.
- `callerAs(role, id?)`: a tenant-scoped `TenantCaller`, built with `callerInScope(asRole(...), 'tenant')`. This is what authorization, audit and analytics see.
- `callerContextAs(role, id?)`: a `TenantCallerContext` for a specific role, for example the granter in an `assignRole` call.
- `strangerCaller()`: an anonymous `Caller`, which the evaluator sees as the `guest` role.

## Relationships
- Imports `anonymousCaller`, `callerInScope` and `isAudienceName` from `src/kernel/permissions.ts`. The factories use them to decide audience versus staff and to build callers.
- Imports the `AuthContext`, `Caller`, `CallerContext`, `TenantCaller` and `TenantCallerContext` types from `@types`.
- The listed access and account tests (unit and integration) are its consumers. They use these factories to supply callers and contexts when exercising services.

## Notes
- Staff hold an authenticator app, or their role grants nothing (see `callerInScope`). `asRole` therefore arms the authenticator for every non-audience role.
- Every persona except `unverified` has a proven address, so a staff member is also a customer.
- A platform-scope caller is not provided here. Build one with `callerInScope(asOperator(), 'platform')`.
