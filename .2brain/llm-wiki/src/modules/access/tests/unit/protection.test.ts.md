---
source: src/modules/access/tests/unit/protection.test.ts
source_sha256: c332ffcbecd35d73af4396ea022bc439ad02891eeb23f9ca2f81b13b43264214
context_sha256: d48c15b2b0ff41fbb55558efd88da2347629117a8188ebb2cb9572c3e60105e5
generated_at: 2026-12-14T11:09:01.515073+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/tests/unit/protection.test.ts

## Purpose
Unit tests for the protection of staff accounts: which accounts count as holding a staff role, and who may change them. The rule is that only a caller holding `assign:Role` may change a staff account. Membership rows are a mocked table, so each case is pure. The same rule is covered end to end, through real routes and a real database, by the integration users suite.

## Key elements
- `Row`: shape of a membership row (`userId`, `tenantId` or `null` for platform, `role`, `scope`).
- `memberships` map and `jest.mock('../../repository')`: replace `membershipRepository` (`findByUserId`, `findByUserIds` filtered by scope and tenant) with reads from the map. `tenantRepository` is an empty object.
- `recorded` array and the mock of `@infrastructure/observability/audit`: keeps the real module but replaces `recordAudit` with a push of the audit fields onto `recorded`.
- `hold(userId, tenant, platform?)`: seeds a tenant role (under `DEPLOYMENT_TENANT_ID`) and/or a platform role for a user.
- `beforeEach`: clears `memberships` and `recorded`.
- Test groups:
  - `holdsStaffRole`: every `PRESET_ROLES` entry with tenant scope and `assignable !== false` counts as staff. The platform `operator` counts too. A user with no membership does not.
  - `staffHoldersAmong`: returns the set of staff holders among a list of ids, in either scope.
  - `mayChangeAccount`: truth table over (account holds staff role, caller holds `assign:Role`).
  - `canChangeAccount`: table of caller role against owner role, plus self-change, the system actor and an unprivileged `testCallerContext`.
  - `roleProtectedRefusal`: returns `undefined` for a customer account and records no audit. For a staff account it returns a 403 with code `ROLE_MANAGEMENT_REQUIRED` and records a failed `security.forbidden` audit with `metadata.reason: 'role_protected'`.

## Relationships
- `../../services` (`accessService`) and `../../domain` (`mayChangeAccount`): the code under test.
- `@kernel/permissions`: supplies `PRESET_ROLES` and `systemCallerContext`.
- `@kernel/access/tenant`: supplies `DEPLOYMENT_TENANT_ID` for tenant-scope rows.
- `@tests/callers` (`tests/support/callers.ts`): supplies `callerContextAs(role, userId)` and `testCallerContext`.
- `../../repository` and the audit module are mocked; no database is touched.

## Notes
- `jest.mock` factories read the module-level `memberships` and `recorded` variables. This works only because those variables are used lazily, inside the mocked functions.
- In the `canChangeAccount` table, an owner role of `'operator'` is seeded as a platform-only membership, and `null` means no membership (a customer).
- Per the tests, the caller's own account gets no special treatment: a `support` caller cannot change their own staff account.
- The system actor skips the check.
- A caller with no role (`testCallerContext`) cannot change a staff account.
