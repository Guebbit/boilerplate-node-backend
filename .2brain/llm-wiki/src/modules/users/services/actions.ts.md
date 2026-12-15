---
source: src/modules/users/services/actions.ts
source_sha256: 1877d454a6eed2078f7c7f0cf812ee4d062012330ce22d293fb77641fb8f3f1c
context_sha256: 1ed963b3f172b2a44d86e3dc257a49835ca47fb19277ae9a7c24bb1f5f21addb
generated_at: 2026-12-14T12:21:11.687137+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/actions.ts

## Purpose
Builds the `User.actions` block: a set of boolean flags saying what one caller may do to one account. Flags combine the caller's held rules, the protection of staff accounts (`mayChangeAccount` from `access`), and the account's own state (deleted, active, scheduled purge). Clients can therefore avoid offering moves the server would refuse. The presenter only maps the finished block.

## Key elements
- `ActionsSubject`: `Pick<UserWire, 'id' | 'active' | 'deletedAt' | 'purgeAt'>`, the fields of an account the function reads.
- `userActionsFor(user, ownerHoldsRole, ownerHoldsTenantRole, caller, now = new Date())`: a pure function that returns a `UserActions` object. It does no lookups and no I/O. The caller of the function makes the two lookups it needs (whether the owner holds a staff role, and the caller's keys) once per request or page.

Flags returned:
- `update`: the account is reachable and the caller holds `update:User`.
- `assignRole`: the caller holds `assign:Role` and the account is not deleted.
- `revokeRole`: same as `assignRole`, and the owner also holds a tenant-scoped staff role.
- `delete`: reachable, holds `delete:User`, and not already deleted.
- `hardDelete`: reachable and holds `delete:User`. It is not gated on deleted state.
- `restore`: reachable, holds `delete:User`, the account is deleted, and `purgeAt` is not at or before `now`.
- `activate` / `deactivate`: reachable, holds `ban:User`, and the account is inactive or active respectively.

## Relationships
- `@kernel/ability` (`src/kernel/ability.ts`): `heldRules(caller)` supplies the caller's held rules, checked with `.has(...)`.
- `@modules/access` (`src/modules/access/index.ts`): `mayChangeAccount({ holdsAssignRole }, { holdsStaffRole })` decides whether the account is reachable. The protection logic is in `src/modules/access/domain/protection.ts`.
- `../model` (`src/modules/users/model.ts`): provides `UserWire`, the source of `ActionsSubject`.
- `@types` (`src/types/index.ts`, `src/types/auth-context.ts`): provide the `Caller` and `UserActions` types.
- `src/modules/users/tests/unit/actions.test.ts`: unit tests for this module.
- `src/modules/users/services/read.ts`: a sibling service in the users module. Its link to this file is not visible here.

## Notes
- `activate` and `deactivate` both depend on `ban:User`. An inactive account counts as banned, and support has no `ban:User`.
- The role flags depend on the `assign:Role` grant, not on the staff-account protection. Anyone holding `assign:Role` passes that protection anyway, and nobody else reaches the role door.
- `active` defaults to `true` when `user.active` is undefined.
- A row scheduled for erasure by its owner that is past `purgeAt` waits only for the purge job and cannot be restored.
- `hardDelete` ignores deleted state, unlike `delete`.
