---
source: src/modules/access/tests/factories.ts
source_sha256: eb58f1ad9b99c4fb9edbf2a4d079eba6a50d990afb94a6b241ee1f6f0b3a2141
context_sha256: 64a57abe70f567bc5e08dd2579489788eb75b3ffeb0017d31c67f1e4d73f91a7
generated_at: 2026-12-29T06:15:36.979552+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/tests/factories.ts

## Purpose
The test-side entry point into the `access` module's storage, for use by sibling modules' tests. Siblings are blocked by an import boundary from reaching `../model` or `../audit` directly, so this file re-exports what they need and provides a membership seeder.

## Key elements
- `membershipModel`: re-export from `../model`. A sibling's test can spy on a write to force a role grant to fail.
- `accessAuditActions`: re-export from `../audit`. Tests assert against the real audit action names.
- `seedMembership(userId, tenantId, scope, role)`: places a user in a tenant, or on the platform when `tenantId` is `null`, with a role. It returns `Promise<MembershipDocument>`. It first runs `validateGrant(scope, role, [ASSIGN_RULE])`. It then calls `membershipRepository.upsertRole` with the validated (lowered) role.

## Relationships
- `../repository`: `seedMembership` writes through `membershipRepository.upsertRole`.
- `../services/grants`: uses `validateGrant` and `ASSIGN_RULE` to check the role.
- `../model` and `../audit`: sources of the two re-exports.
- Consumers: the `access`, `account`, `api-keys` and `users` test suites listed as graph neighbors. `users/tests/factories.ts` is the sibling factory file.

## Notes
- `seedMembership` takes no granter, so no escalation check is applied. It is meant for seeders, migrations and fixtures, which have no one to escalate from. `assignRole` instead requires a granter, because an optional one made "no granter" mean "no check".
- The role is still validated against the model, so a typo in a fixture fails loudly instead of seeding a member who can do nothing.
- Validation runs inside `Promise.resolve().then(...)`, so a validation failure comes back as a rejected promise, not a synchronous throw.
