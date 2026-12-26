---
source: src/modules/users/role-routes.ts
source_sha256: fbe674defb22dce01942c757f183316e312f6756152f1473e1ed6fb70a5951a2
context_sha256: 359406c269901aa3f6d69fcc26e7a8b65c4d1e788bb8a75ddaa480eab167b9dd
generated_at: 2026-12-25T00:34:25.709273+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/role-routes.ts

## Purpose
Defines the Express router for the "role door": `POST /users/:id/assign-role` and `POST /users/:id/revoke-role`. These are the only way an existing account gains or loses a staff role. The router is separate from the main users router because these routes use `isAuth` (not `isAuthOrCredential`), so API keys and personal tokens are rejected with a 401.

## Key elements
- `router` — the exported Express `Router`.
- `POST /:id/assign-role` — runs `getAuth`, `isAuth`, `requirePermission('assign', 'Role')`, then `postAssignRole`.
- `POST /:id/revoke-role` — same guard chain, then `postRevokeRole`.

## Relationships
- `src/kernel/middlewares/authorizations.ts` — supplies `getAuth`, `isAuth` and `requirePermission`, which guard each route.
- `src/modules/users/controllers/post-user-role.ts` — supplies the handlers `postAssignRole` and `postRevokeRole`.
- `src/modules/users/module.ts` — the module that exposes this router. The file's own comments say it is mounted after the `./routes` router.
- `src/modules/users/tests/unit/role-routes.test.ts` — unit tests for this router.

## Notes
- The guards are attached per route, not to the whole router. A key calling any other `/users` path still reaches the earlier router and gets its own answer, not a 401 from here.
- `assign:Role` is `credential: false`. The earlier `./routes` router lets credentials through, so a credential request reaches this router and `isAuth` answers it 401.
- The critical step-up and the `ROLE_MANAGEMENT_REQUIRED` refusal come from the `assign:Role` rule in `access`, so the router adds no further checks.
- There is no `If-Match` check. If two callers name different roles, the last one wins. A repeated request answers 409.
- Revoke uses the same `assign` / `Role` permission as assign.
- Further docs: `docs/modules/users.md#the-role-door`.
