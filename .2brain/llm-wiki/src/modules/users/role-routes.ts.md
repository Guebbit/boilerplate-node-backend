---
source: src/modules/users/role-routes.ts
source_sha256: a864925809171788247b76f1d50a13651d366652be9fc0699faa42e16532093e
context_sha256: 359406c269901aa3f6d69fcc26e7a8b65c4d1e788bb8a75ddaa480eab167b9dd
generated_at: 2026-12-14T12:20:29.176380+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/role-routes.ts

## Purpose
Express router for the "role door": `POST /users/:id/assign-role` and `POST /users/:id/revoke-role`. These are the only way an existing account gets a staff role or loses one. It lives in its own router because it uses `isAuth` rather than `isAuthOrCredential`. The `assign:Role` permission is `credential: false`, so an API key must never manage staff roles.

## Key elements
- `router`: the exported Express `Router`.
- `POST /:id/assign-role`: runs `getAuth`, `isAuth`, `requirePermission('assign', 'Role')`, then `postAssignRole`. It gives the account the role named.
- `POST /:id/revoke-role`: runs the same guard chain, then `postRevokeRole`. It takes the account's staff role away.

## Relationships
- `@kernel/middlewares/authorizations` supplies `getAuth`, `isAuth` and `requirePermission`. The guards are attached to each route, not to the router.
- `./controllers/post-user-role` supplies the handlers `postAssignRole` and `postRevokeRole`.
- `src/modules/users/module.ts` is a neighbor in the graph. The file says this router is mounted after the router in `./routes`, so it should be wired up in the module.
- `src/modules/users/tests/unit/role-routes.test.ts` is the unit test for this router.

## Notes
- **Mount order matters.** The router in `./routes` lets API keys in and is mounted first. A key's request to a role path falls through to this router, where `isAuth` answers 401.
- **Guards are per route on purpose.** If they were on the router, a key calling any other `/users` path would get a 401 from here instead of its own answer from the earlier router.
- **No extra checks in this file.** `assign:Role` carries the critical step-up and the `ROLE_MANAGEMENT_REQUIRED` refusal itself, through its rule in `access`.
- **No `If-Match` concurrency control.** If two callers name different roles, the last one wins. A repeated request answers 409.
- Further docs are in `docs/modules/users.md#the-role-door`.
