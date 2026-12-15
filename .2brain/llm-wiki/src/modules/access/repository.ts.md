---
source: src/modules/access/repository.ts
source_sha256: 374e41a3f80633f8b8270662d5a43dff266ba01dfb8f0d3c592b7019a02e4db5
context_sha256: 772f6bd68a3823d9f60833cd04e0495d5e7690441bb09880e55b9a13f2d12968
generated_at: 2026-12-14T11:07:09.780541+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/repository.ts

## Purpose
The single data-access layer for the tenant and membership collections. It only shapes Mongoose queries; the module header states that all invariants live in `./services/`.

## Key elements
- `tenantRepository.upsertBySlug(slug, name, id?)`: create-or-return a tenant keyed on `slug`. It uses `$setOnInsert` only, so an existing tenant keeps its `slug`, `name` and `_id`. An optional `id` becomes `_id` on insert only.
- `membershipRepository.findByUserId(userId)`: every membership a user holds.
- `membershipRepository.findOne(userId, tenantId, scope)`: one membership row, or `null`.
- `membershipRepository.upsertRole(userId, tenantId, scope, role, session?)`: create or overwrite the role in one `(userId, tenantId, scope)` place. It accepts an optional transaction session.
- `membershipRepository.deleteById(id, session?)`: delete one row by `_id`, optionally in a transaction.
- `membershipRepository.deleteByUserId(userId, session?)`: delete all of a user's rows, optionally in a transaction. The comment says it is for a hard delete's cascade.
- `membershipRepository.findByUserIds(userIds, tenantId, scope)`: batched version of `findOne` for several users in one place.
- `membershipRepository.findUserIdsByRoles(tenantId, roles)`: distinct `userId`s holding any of the given roles in a tenant. It is hard-coded to `scope: 'tenant'` and is documented as served by the `{ tenantId, role }` index.

## Relationships
- `src/modules/access/model.ts`: supplies `tenantModel` and `membershipModel`, plus the `TenantDocument` and `MembershipDocument` types used in return signatures.
- `src/types/index.ts` (imported as `@types`): supplies the `AuthorizationScope` type for the `scope` parameters.
- `src/modules/access/services/memberships.ts`: the intended consumer. The session parameters are documented as joining writes to a caller's transaction (account create/update, hard-delete cascade).
- `src/modules/access/tests/factories.ts` and `src/modules/access/tests/integration/access.test.ts`: related through the dependency graph. The file itself does not show how they use the repositories.

## Notes
- `tenantId` is `string | null` in the membership queries, so rows with a `null` tenant are queryable. `findUserIdsByRoles` takes only a `string` tenant id.
- Both upserts use `upsert: true` with `returnDocument: 'after'`, so they never resolve `null`.
- The delete methods return `{ deletedCount?: number }`.
- Only `upsertRole`, `deleteById` and `deleteByUserId` accept a session. Reads and `tenantRepository.upsertBySlug` do not.
