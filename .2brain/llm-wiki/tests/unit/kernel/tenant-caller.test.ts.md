---
source: tests/unit/kernel/tenant-caller.test.ts
source_sha256: 6202aeedf5d42265d09177a1721a10e725262c67dd9439e8ba790df04d913085
context_sha256: 307f5cdaf837a3ecc9cb4750ba65d66b6d52341bf40fcee41dc71899b819ae7a
generated_at: 2026-12-14T09:17:11.301420+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/tenant-caller.test.ts

## Purpose
Unit tests for the one-tenant invariant on `Caller`'s discriminated union. A stranger, the system actor, and any tenant-scope caller all carry the fixed `DEPLOYMENT_TENANT_ID`, never `null`. `null` is reserved for platform scope.

## Key elements
- **`anonymousCaller` tests**: an anonymous caller has `scope === 'tenant'` and `tenantId === DEPLOYMENT_TENANT_ID`.
- **`SYSTEM_ACTOR` test**: its `tenantId` is `DEPLOYMENT_TENANT_ID`, not null.
- **`callerInScope` tests**:
  - With `asRole('customer')` and `'tenant'`, the result has `scope === 'tenant'` and `tenantId === TEST_TENANT_ID`, the resolved caller's own tenant id.
  - With `asOperator()` and `'platform'`, the result has `scope === 'platform'` and `tenantId === null`. This holds even when the caller also holds a site role.

## Relationships
- `@kernel/permissions`: provides the code under test (`anonymousCaller`, `callerInScope`, `SYSTEM_ACTOR`).
- `@kernel/access/tenant` (`src/kernel/access/tenant.ts`): provides `DEPLOYMENT_TENANT_ID`, the expected tenant id for stranger and system callers.
- `tests/support/callers.ts`: provides the fixtures `asOperator`, `asRole` and `TEST_TENANT_ID`.

## Notes
- The tests assume `TEST_TENANT_ID` is the tenant id carried by `asRole(...)` callers. The file does not show how it relates to `DEPLOYMENT_TENANT_ID`.
