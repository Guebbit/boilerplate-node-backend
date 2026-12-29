---
source: tests/support/callers.ts
source_sha256: a956820551a2598f45b183c1d9add9cbbb142c9785b7f7e1ec22c00000483fb6
context_sha256: dca7fa7e9dbd89039c80caf9860897b3e248b64d3495c88865e285ceafdc80db
generated_at: 2026-12-29T06:42:37.088228+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/callers.ts

## Purpose
Test-support factories for the callers a test acts as, expressed by authorization ROLE rather than by flag. Each factory returns a full `AuthContext` (what services take), where only `roles` and `tenantId` matter to authorization and the identity fields are filler. Roles come from `shared/rules/authorization-roles.generated.yaml`, so a renamed preset fails here rather than deep inside a route's integration test.

## Key elements
- `TEST_TENANT_ID` (`'default'`): the single tenant every fixture belongs to. Multi-tenant behaviour is left to the conformance suite.
- `asRole(role, id?)`: builds an `AuthContext` for a staff role (`manager`, `support`, `editor`, `moderator`, `admin`, or a module-declared role) or an audience (`customer`, `unverified`).
  - An audience name stores no tenant role, so `roles.tenant` is `null`.
  - Staff get `authenticatorArmed: true`.
  - Everyone except `unverified` is `verified`.
- `asCustomer`, `asAdmin`, `asManager`: shorthands over `asRole` with default ids (`test-customer`, `test-admin`, `test-manager`).
- `asOperator(id?)`: a platform-scope operator (`roles.platform: 'operator'`, no tenant role). It is not a super-admin and holds no bare key, so it cannot read one tenant's orders, customers or messages. It is the counterpart to `asAdmin` in scope tests.
- `testCallerContext`: a `CallerContext` for unit tests that call a service directly. The caller is anonymous and `analyticsConsent` is `false`.
- `sessionCallerContext`: `testCallerContext` plus `sessionEpoch: 0`, for credential writes that apply only under the account's session epoch.
- `callerAs(role, id?)`: a tenant-scope `TenantCaller`, built with `callerInScope(asRole(...), 'tenant')`. This is what authorization decisions, audit rows and analytics events see.
- `callerContextAs(role, id?)`: a `TenantCallerContext` with a role-specific caller and `analyticsConsent: false`. Use it when anonymous isn't enough, for example the granter in an `assignRole` call.
- `strangerCaller()`: an anonymous `Caller`, the `guest` role in the tenant.

## Relationships
- Imports `anonymousCaller`, `callerInScope` and `isAudienceName` from `src/kernel/permissions.ts`. That module decides which names are audiences and how an `AuthContext` becomes a scoped `Caller`.
- Imports the types `AuthContext`, `Caller`, `CallerContext`, `TenantCaller` and `TenantCallerContext` from `@types`.
- Used as a shared fixture by the access tests (`access.test.ts`, `protection.test.ts`) and by the account integration tests: auth-races, consent-withdrawal, erasure-ledger, export, link-crash-window, mail-recipient-budget, oauth-link, password-change-notice, password-hashing, persisted-locale, profile-audit and purge-deletions.

## Notes
- `asOperator` sets `platform` rather than `tenant`. Reach platform scope with `callerInScope(asOperator(), 'platform')`, spelled out at the call site, since `callerAs` is tenant-only.
- Staff are marked `authenticatorArmed`. The source says a role grants nothing without an authenticator app (see `callerInScope`).
- Every persona except `unverified` has a proven address, so a staff member is also a customer.
- Identity values (`email`, `username`, `authTime`, `amr`) are generated filler. Don't assert on them as authorization inputs.
