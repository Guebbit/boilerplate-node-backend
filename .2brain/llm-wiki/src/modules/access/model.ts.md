---
source: src/modules/access/model.ts
source_sha256: 1704e299862a6c6743a66588af9b1e84a7b61f95f8c2a9ebc4b509a6f3997c20
context_sha256: 0ee26cec6c7a034fdb4130c44ef24b3e565cbb937ffff4355ca6b11133fe8977
generated_at: 2026-12-14T11:06:29.271992+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/model.ts

## Purpose
Defines the two Mongoose collections that store the authorization model: `Tenant` (the sites) and `Membership` (who holds which role where). The module is deliberately routeless. It is the domain that the kernel's permission, ability and query code ask about, not the asking itself. Role definitions are not stored here. They live in `shared/rules/authorization-roles.generated.yaml`, so the database holds only *who* has a role, never *what* a role grants.

## Key elements
- `TenantDocument`: a site with `slug`, `name` and optional timestamps. The slug is lower-cased and trimmed, unique, and is what a deployment names in configuration. A deployment holds exactly one tenant.
- `MembershipDocument`: one person holding one role in one place. Its fields are `userId`, `tenantId` (`null` for a platform membership), `role` and `scope` (an `AuthorizationScope`).
- `tenantModel` / `TenantModel`: the `Tenant` model and its type.
- `membershipModel` / `MembershipModel`: the `Membership` model and its type.
- Membership indexes:
  - Unique on `{ userId, tenantId, scope }`, giving one membership per person per place.
  - `{ userId }`, for the resolver's per-request lookups.
  - `{ tenantId, role }`, for finding who holds a role in a site (for example a staff notice's audience).

## Relationships
- Imports `AUTHORIZATION_SCOPES` and `AuthorizationScope` from `@types` (`src/types/index.ts`). The `scope` field's `enum` is built from the former.
- The module's `./services/` hold the write invariants, so `src/modules/access/services/memberships.ts` works on these models. `src/modules/access/repository.ts`, `src/modules/access/index.ts` and `src/modules/access/tests/factories.ts` are also neighbors of this file. The model file itself contains no import of any of them.
- Per its header, `account`, `api-keys` and `users`, plus `db` scripts and `scenarios`, consume this domain.

## Notes
- `userId` and `role` are lower-cased by Mongoose setters, and `slug` is lower-cased as well. The `userId` comment says the setter also runs on query filters, `$in` and an upsert's filter, but not on regular expressions. A regex match on `userId` must therefore be written in lower case.
- The unique index includes `tenantId`, which is `null` for platform memberships. Platform memberships are therefore keyed by `userId` and `scope` alone.
- The model is typed with `Document` interfaces, and both schemas use `timestamps: true`.
