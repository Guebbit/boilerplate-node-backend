---
source: src/modules/personal-tokens/routes.ts
source_sha256: d11462a18783b645b1089599d9d928d5804cff074b30de3e81175ebaa6e4520d
context_sha256: eb84acec8767567a4fa01277e2212662b108ae705644101044f4db883d8db50c
generated_at: 2026-12-29T06:33:23.945053+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/routes.ts

## Purpose
Defines the two Express routers of the `personal-tokens` module. One serves a user's own tokens under `/account`. The other gives staff access to every person's tokens under `/personal-tokens`. Every route runs `getAuth`, `isAuth` and `noStore`, then its own `requirePermission` check. The file uses `isAuth` (a session), not `isAuthOrOwnerToken`, because a token never manages tokens.

## Key elements
- **`accountRouter`**: mounted at `/account`. Routes:
  - `GET /personal-tokens`: `read` permission, `listPersonalTokens`.
  - `GET /personal-tokens/options`: `read` permission, `getPersonalTokenOptions`. It returns what a creation accepts.
  - `GET /personal-tokens/:id`: `read` permission, `getPersonalToken`.
  - `POST /personal-tokens`: `create` permission, `createPersonalToken`.
  - `DELETE /personal-tokens/:id`: `delete` permission, `revokePersonalToken`.
- **`staffRouter`**: mounted at `/personal-tokens`. It applies `getAuth, isAuth, noStore` once with `use`. Routes:
  - `GET /`: `readAll` permission, `listAllPersonalTokens`. It lists every person's tokens with the owner.
  - `DELETE /:id`: `deleteAll` permission, `revokePersonalTokenAsStaff`. It revokes any person's token.

## Relationships
- `@kernel/middlewares/authorizations` provides `getAuth`, `isAuth` and `requirePermission`. All permission checks use the `PersonalToken` subject.
- `@infrastructure/http/middlewares/cache` provides `noStore`, applied to every route.
- `controllers/get-personal-tokens` provides `listPersonalTokens` and `listAllPersonalTokens`.
- `controllers/get-personal-token` provides `getPersonalToken`.
- `controllers/get-personal-token-options` provides `getPersonalTokenOptions`.
- `controllers/post-personal-token` provides `createPersonalToken`.
- `controllers/delete-personal-token` provides `revokePersonalToken` and `revokePersonalTokenAsStaff`.
- `module.ts` is a neighbor in the graph. The mount points above are stated in this file's header comment, not defined here.

## Notes
- `/personal-tokens/options` is registered before `/personal-tokens/:id`. Otherwise `options` would be read as an id.
- The `options` route requires `read`, not `create`, because `create` asks for a fresh login.
- Per the header comment, no permission rule other than `create` can be held by a token.
- The `accountRouter` routes repeat the middleware chain on each route. `staffRouter` applies it once with `use`.
- The header points to `docs/modules/personal-tokens.md#routes` for more detail.
