---
source: tests/unit/kernel/tenant-caller.test.ts
source_sha256: 6202aeedf5d42265d09177a1721a10e725262c67dd9439e8ba790df04d913085
context_sha256: 307f5cdaf837a3ecc9cb4750ba65d66b6d52341bf40fcee41dc71899b819ae7a
generated_at: 2026-12-14T14:01:49.218138+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/tenant-caller.test.ts

## Purpose
Unit tests for the one-tenant invariant of the `Caller` discriminated union. A stranger, the system actor, and any tenant-scope caller must all carry the fixed `DEPLOYMENT_TENANT_ID`, never `null`. `null` is reserved for platform scope.

## Key elements
- **`anonymousCaller` tests**: an anonymous caller has `scope === 'tenant'` and `tenantId === DEPLOYMENT_TENANT_ID`.
- **`SYSTEM_ACTOR` test**: `SYSTEM_ACTOR.tenantId` equals `DEPLOYMENT_TENANT_ID`, not `null`.
- **`callerInScope` tests**:
  - `callerInScope(asRole('customer'), 'tenant')` returns a tenant-scope caller whose `tenantId` is `TEST_TENANT_ID`, the resolved caller's own tenant id.
  - `callerInScope(asOperator(), 'platform')` returns a platform-scope caller with `tenantId === null`. This holds even when the caller also holds a site role.

## Relationships
- `@kernel/permissions`: supplies the code under test (`anonymousCaller`, `callerInScope`, `SYSTEM_ACTOR`).
- `@kernel/access/tenant`: supplies `DEPLOYMENT_TENANT_ID`, the expected tenant id for anonymous and system callers.
- `tests/support/callers.ts`: supplies the fixtures `asOperator`, `asRole` and `TEST_TENANT_ID`, used to build input callers and the expected tenant id.

## Notes
- The tests use `describe`/`it`/`expect` without importing them, so they rely on global test functions.
- The tenant-scope test compares against `TEST_TENANT_ID`, not `DEPLOYMENT_TENANT_ID`. The file doesn't show whether the two are equal.
