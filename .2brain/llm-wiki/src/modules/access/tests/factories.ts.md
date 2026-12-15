---
source: src/modules/access/tests/factories.ts
source_sha256: eb58f1ad9b99c4fb9edbf2a4d079eba6a50d990afb94a6b241ee1f6f0b3a2141
context_sha256: 2717296051e007b5dd9f0d448daa341f881c2b0258c962543bd1c45ab3833083
generated_at: 2026-12-14T11:08:27.112008+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/tests/factories.ts

## Purpose
The test-side entry point into the `access` module's storage, for use by sibling modules' tests. Siblings can't import `../model` or `../audit` directly because of an import boundary, so they get the membership model, the audit action names, and a seeding helper through this file instead.

## Key elements
- **`membershipModel`** (re-export from `../model`): the membership rows. A sibling's test can spy on a write here to force a role grant to fail.
- **`accessAuditActions`** (re-export from `../audit`): the audit actions `access` records, so tests assert on the real action names.
- **`seedMembership(userId, tenantId, scope, role)`**: places a user in a tenant with a role and returns a `Promise<MembershipDocument>`.
  - `tenantId` is `null` for a platform role.
  - `scope` is an `AuthorizationScope`.
  - It checks the role with `validateGrant(scope, role, [ASSIGN_RULE])`, then persists it through `membershipRepository.upsertRole`.

## Relationships
- `src/modules/access/repository.ts`: `seedMembership` persists through its `membershipRepository`.
- `src/modules/access/services/grants.ts`: supplies `validateGrant` and `ASSIGN_RULE`, so the role is checked against the model.
- `src/modules/access/model.ts`: source of `membershipModel` and the `MembershipDocument` type.
- `src/modules/access/audit.ts`: source of `accessAuditActions`.
- `src/types/index.ts` (`@types`): provides `AuthorizationScope`.
- Neighbors such as `src/modules/users/tests/factories.ts` and the access, users, account and api-keys test suites listed in the graph sit on the consuming side of this file's exports.

## Notes
- `seedMembership` takes no granter. It is meant for seeders, migrations and fixtures, which have nobody to escalate from. `assignRole` takes a required granter, because an optional one made "no granter" mean "no check".
- It still validates the role. A typo in a fixture throws instead of seeding a member who can do nothing.
- The validated (lowered) role returned by `validateGrant` is what gets stored.
