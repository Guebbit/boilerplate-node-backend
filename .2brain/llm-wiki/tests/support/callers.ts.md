---
source: tests/support/callers.ts
source_sha256: d7dfb8c28b078bfe28c708a38db7ff1ea94765fc80731ae11a6e6f5f11ddef7c
context_sha256: ade582ac812ec42be847a4f381eb48872a85808a6ed03463d8f7d91909980939
generated_at: 2026-12-14T13:23:31.838724+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/callers.ts

## Purpose
Test fixtures that build the actors a test acts as, by role (manager, support, operator, etc.) rather than by flag. Each factory returns a full `AuthContext` (what services take) or a `Caller`/`CallerContext`. Only `roles` and `tenantId` feed authorization decisions. Identity fields are filler. Roles come from `shared/rules/authorization-roles.generated.yaml`, so a renamed preset fails here instead of in a distant integration test.

## Key elements
- `TEST_TENANT_ID` (`'default'`): the single tenant every fixture belongs to. Multi-tenant behaviour is left to the conformance suite.
- `asRole(role, id?)`: builds a tenant-scoped `AuthContext`. If `role` is an audience name (`customer`, `unverified`), the stored tenant role is `null`. Otherwise the role is stored as the tenant role. Staff get `authenticatorArmed: true`. `verified` is false only for `unverified`.
- `asCustomer`, `asAdmin`, `asManager`: thin wrappers over `asRole` with default ids.
- `asOperator`: a platform-scope `AuthContext` with `roles.platform = 'operator'` and no tenant role. It holds no bare key, so it is not a super-admin. It is the counterpart to `asAdmin` in scope tests.
- `testCallerContext`: a `CallerContext` with an anonymous caller and `analyticsConsent: false`, for unit tests that call a service directly.
- `callerAs(role, id?)`: a `TenantCaller`, built with `callerInScope(asRole(...), 'tenant')`.
- `callerContextAs(role, id?)`: a `TenantCallerContext` wrapping `callerAs`, for tests that need a specific role (e.g. the granter in `assignRole`).
- `strangerCaller()`: an anonymous `Caller`, which the evaluator sees as the `guest` role.

## Relationships
- Imports `anonymousCaller`, `callerInScope` and `isAudienceName` from `src/kernel/permissions.ts`. `isAudienceName` decides whether a role is stored. `callerInScope` turns an `AuthContext` into a scoped `Caller`.
- Imports the `AuthContext`, `Caller`, `CallerContext`, `TenantCaller` and `TenantCallerContext` types from `@types`.
- The access module's integration and unit tests and the account module's integration tests listed as neighbors use these helpers to set up callers. These include auth-races, consent-withdrawal, erasure-ledger, export, oauth-link and the password, locale, profile-audit and reset-terms tests.

## Notes
- Staff roles get an armed authenticator because, per the inline comment, a role without one grants nothing in `callerInScope`.
- A platform-scope `Caller` is not provided. The file says to build one with `callerInScope(asOperator(), 'platform')` where needed.
- `asRole` accepts any string, including module-declared roles. It does not validate the role against the generated YAML itself.
