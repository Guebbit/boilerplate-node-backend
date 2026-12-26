---
source: src/modules/access/tests/factories.ts
source_sha256: eb58f1ad9b99c4fb9edbf2a4d079eba6a50d990afb94a6b241ee1f6f0b3a2141
context_sha256: 5151a65e4ada89b2df0b236aa7598f6f7c22075b3173c2089f43bbbc562c6f25
generated_at: 2026-12-24T23:51:28.951202+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/tests/factories.ts

## Purpose
The test-side entry point into the `access` module's storage, for use by sibling modules' tests. Sibling modules have an import boundary that blocks them from importing `access`'s `../model` or `../audit` directly. This file re-exports what they need and adds a membership seeding helper, so they can force a membership write to fail, assert on audit action names, or seed memberships.

## Key elements
- `membershipModel`: re-exported from `../model`. A sibling's test can spy on a write to this model to force a role grant to fail.
- `accessAuditActions`: re-exported from `../audit`. Tests assert against the real audit action names.
- `seedMembership(userId, tenantId, scope, role)`: places a user in a tenant, or on the platform when `tenantId` is `null`, with a role. It returns `Promise<MembershipDocument>`. It first runs `validateGrant(scope, role, [ASSIGN_RULE])`, then calls `membershipRepository.upsertRole` with the validated (lowered) role.

## Relationships
- Imports `membershipRepository` from `src/modules/access/repository.ts`, and `ASSIGN_RULE` and `validateGrant` from `src/modules/access/services/grants.ts`.
- Imports the `MembershipDocument` type from `src/modules/access/model.ts`, and re-exports `membershipModel` from there.
- Re-exports `accessAuditActions` from `src/modules/access/audit.ts`.
- Uses the `AuthorizationScope` type from `@types`.
- Other modules' tests are the intended consumers, for example those under `users`, `api-keys` and `account`. The graph also lists `src/modules/users/tests/factories.ts`, `scenarios/access-model.ts` and `src/modules/access/tests/integration/access.test.ts` as related files. The file content doesn't show how they use it.

## Notes
- `seedMembership` takes no granter, unlike `assignRole`. The code comment says `assignRole` requires a granter because an optional one made "no granter" mean "no check". Use `seedMembership` only for seeders, migrations and fixtures, which have nobody to escalate from.
- The role is still validated against the model, so a typo in a fixture fails loudly instead of seeding a member with no abilities.
- The validation runs inside `Promise.resolve().then(...)`, so a validation error surfaces as a rejected promise rather than a synchronous throw.
