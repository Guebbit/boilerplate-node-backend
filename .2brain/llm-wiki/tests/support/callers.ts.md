---
source: tests/support/callers.ts
source_sha256: d7dfb8c28b078bfe28c708a38db7ff1ea94765fc80731ae11a6e6f5f11ddef7c
context_sha256: b522e8367e7acaf4e8893aa21a5779c02640ad23bcdadc83e8dcc0a936760a03
generated_at: 2026-12-14T08:45:39.651982+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/callers.ts

## Purpose
Test fixtures that produce the actors a test runs as, named by authorization **role** (manager, support, customer, etc.) rather than by flags. A role is what the authorization model decides from, so tests that name the role exercise the rules that separate personas. Role names are drawn from `shared/rules/authorization-roles.generated.yaml`, so a renamed preset breaks here instead of in a distant integration test.

## Key elements
- `TEST_TENANT_ID` (`'default'`): the single tenant every fixture belongs to. Multi-tenant behaviour is left to the conformance suite.
- `asRole(role, id?)`: builds a full `AuthContext` for a persona. A staff role is stored as `roles.tenant`. An audience name (checked with `isAudienceName`, e.g. `customer`, `unverified`) stores no role (`null`). Staff get `authenticatorArmed: true`. `verified` is true for every persona except `unverified`.
- `asCustomer`, `asAdmin`, `asManager`: shorthands over `asRole` with default ids.
- `asOperator`: a platform-scoped operator (`roles.platform: 'operator'`, no tenant role). It is not a super-admin and holds no bare key. It is the counterpart to `asAdmin` in scope tests.
- `testCallerContext`: a `CallerContext` with an anonymous caller and `analyticsConsent: false`, for unit tests that call a service directly.
- `callerAs(role, id?)`: a tenant-scope `TenantCaller`, built with `callerInScope(asRole(...), 'tenant')`. This is the shape that authorization decisions, audit rows and analytics events see.
- `callerContextAs(role, id?)`: a `TenantCallerContext` with a specific role's caller and consent off.
- `strangerCaller()`: an anonymous `Caller` (the `guest` role).
- Private `identity(id)`: filler identity fields (email, username, `authTime`, `amr: ['pwd']`, 2FA and consent flags all off).

## Relationships
- Imports `anonymousCaller`, `callerInScope` and `isAudienceName` from `src/kernel/permissions.ts`. The role and scope logic lives there, not here.
- Imports the `AuthContext`, `Caller`, `CallerContext`, `TenantCaller` and `TenantCallerContext` types from `@types` (`src/types/auth-context.ts` and `src/types/index.ts`).
- Used by the notes module integration tests (`capabilities`, `service`), the authorization contract test and the session-failure-fails-closed kernel integration test. Unit tests use it too: HTTP request, analytics, audit, forbidden, ability-rows, access-query-core and authorizations.
- Sits alongside `tests/support/http.ts` in the shared test-support folder.

## Notes
- Only `roles` and `tenantId` are read by authorization decisions. The other identity fields are filler.
- `callerInScope` gives a staff role no grants unless an authenticator is armed. `asRole` arms one for every non-audience role.
- A platform-scope `Caller` is not provided. Build it with `callerInScope(asOperator(), 'platform')`.
- `testCallerContext` is anonymous, so tests that need a granter holding keys (for example an `assignRole` call) should use `callerContextAs`.
