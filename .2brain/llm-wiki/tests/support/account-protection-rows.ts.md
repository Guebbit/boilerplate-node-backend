---
source: tests/support/account-protection-rows.ts
source_sha256: cc775dc49730f57b7def03d4ce7682f02882805d0236afb7a2e08a8d915f7f96
context_sha256: 6d5026eba8647a6910acaefeac3d64c881ea160d07ec488f394bb5124eb35e1a
generated_at: 2026-12-14T13:22:35.782073+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/account-protection-rows.ts

## Purpose
Single source of truth for the write routes on `users` that touch another person's account, and the permission key each one needs. Two cross-cutting suites share it so they can't disagree about which routes the staff-account protection covers: one drives each row through the real app, the other checks the list against the real `users` route table. A new write route must become a row here or an entry in `UNOWNED_WRITES`, or the route sweep fails.

## Key elements
- `Owner` — the target of a request: `user` (a `UserDocument`) and `role` (staff role name, or `null` for a plain customer or the platform-only account).
- `ProtectionRequest` — a ready-to-send request: `method` (`put`/`patch`/`post`/`delete`), `url` with the id filled in, and an optional `body`.
- `ProtectionRow` — one covered route: `route` label (`${module} ${METHOD} ${path}`, matching how `effectiveRouteTable` names it), the permission `key`, and `prepare(owner)`, which builds the request.
- `PROTECTION_ROWS` — the seven rows:
  - `PUT` and `PATCH /:id` need `update:User`. Both send `{ username: 'protection-check' }`.
  - `DELETE /:id`, `DELETE /:id/hard` and `POST /:id/restore` need `delete:User`.
  - `POST /:id/activate` and `POST /:id/deactivate` need `ban:User`.
- `UNOWNED_WRITES` — a map of route label to reason for the `users` write routes that have no account to judge:
  - `POST /search` is a read using POST.
  - `POST /` creates an account.
  - `POST /:id/assign-role` and `POST /:id/revoke-role` are judged by the `assign:Role` grant instead.
- `createOwner(name, role, platformRole?)` — async helper. It creates a verified user (`${name}@owners.test`, username `name`) through `createUser`, passing `role` (or `undefined` when `null`). If `platformRole` is given, it also seeds a platform membership. It returns an `Owner`.
- `onUser` (internal) — builds `prepare` functions that target `/users/${owner.user.id}${suffix}`.

## Relationships
- Imports `createUser` from `src/modules/users/tests/factories.ts` and `seedMembership` from `src/modules/access/tests/factories.ts`, which `createOwner` uses.
- Imports the `UserDocument` type from `src/modules/users` (`index.ts`).
- Consumed by `tests/cross-cutting/account-protection.test.ts`, which sends each row's request through the real app.
- Consumed by `tests/cross-cutting/account-protection-routes.test.ts`, which holds the `users` route table to `PROTECTION_ROWS` and `UNOWNED_WRITES`.

## Notes
- Row count and `route` strings matter: the route sweep compares them with the real route table.
- Reads are intentionally absent; only write verbs are modelled.
- `role: null` covers both plain customers and the platform-only account. The latter gets its platform role through `platformRole`, not through the tenant role.
