---
source: tests/integration/access.test.ts
source_sha256: e25d3f58bcc95f06f7d838bc14ece968f8e3a1e1ac59f050b0b6649945619833
context_sha256: 0ba45fa301c6917bcc15632343c8c52b84aa06e64fb8e8f8dc8137124cec0384
generated_at: 2026-12-14T13:05:26.591973+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/access.test.ts

## Purpose
Integration tests for the demo seed's authorization data, plus the cross-module invariant that a role is stored only in the membership row and never mirrored onto the user document owned by `@modules/users`. Module-scoped tests for the access module's writers (`assignRole`, `revokeRole`, invariants, audit trail) live in `src/modules/access/tests/integration/access.test.ts`. This file holds what spans two modules, along with the demo scenario that seeds both.

## Key elements
- `setupTestDb()`: called at module level to provision the test database.
- `seedUsers`: a local helper that calls `moduleFixtures.users.seed()`. Only the last test uses it.
- `describe('the seeded model')` with four cases:
  - **Demo accounts and root's two jobs:** after `seedAccessModel()`, `SEED_ADMIN_ID` has exactly two memberships, `platform/operator` and `tenant/admin`. The customer (`SEED_USER_ID`) has no tenant membership. The editor and moderator each hold their single tenant role.
  - **Staff roles:** `SEED_MANAGER_ID` and `SEED_SUPPORT_ID` hold `manager` and `support` in the tenant scope. `SEED_OPERATOR_ID` has only the `platform/operator` membership and no tenant one.
  - **Idempotency:** seeding twice leaves the admin with 2 memberships.
  - **Single source of truth:** after seeding users and the access model, the admin's membership role is `admin`. The user document from `userRepository.findById` has no `role` property.

## Relationships
- `@scenarios/access-model` (`seedAccessModel`) is the seeding routine under test.
- `@scenarios/accounts` supplies the `SEED_*_ID` constants.
- `@scenarios/index` (`moduleFixtures`) provides the users seed for the last case.
- `@modules/access` (`accessService`) is queried through `membershipsOf` and `membershipIn`.
- `@kernel/access/tenant` supplies `DEPLOYMENT_TENANT_ID` for tenant-scope lookups.
- `@modules/users/tests/factories` exports `userRepository`, which reads the user document in the invariant test.
- `@tests/setup-test-db` provides the DB lifecycle.
- `@tests/stub` (`asStub`) casts the user document so the `role` property can be checked.

## Notes
- Membership lookups take a scope (`'tenant'` or `'platform'`). Root holds a role in each, because running a tenant and operating the installation are separate jobs.
- A customer is not a stored role. The test expects no membership, and a comment says customer status is computed from `verifiedAt`.
- Membership results are sorted by scope before comparison, so the assertion does not depend on return order.
- The `role`-is-undefined check goes through `asStub<{ role?: unknown }>`, because the user type presumably has no `role` field to access.
