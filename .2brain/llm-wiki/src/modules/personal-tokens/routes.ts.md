---
source: src/modules/personal-tokens/routes.ts
source_sha256: 3e13bb33a855c1b60969eeac7a0ca8ea4d92adc773950e47e46aa774644de34c
context_sha256: d171249811a750708468197ddb365f4abe9afd4accebdc64802695ba4b7d07c8
generated_at: 2026-12-25T00:28:41.572002+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/routes.ts

## Purpose
Defines the two Express routers of the `personal-tokens` module. One lets a signed-in user manage their own tokens. The other lets staff list and revoke anyone's tokens. Every route requires a session, and responses are marked non-cacheable.

## Key elements
- **`accountRouter`**: mounted at `/account`. Its routes are:
  - `GET /personal-tokens` requires `read` on `PersonalToken` and calls `listPersonalTokens`.
  - `GET /personal-tokens/:id` requires `read` and calls `getPersonalToken`.
  - `POST /personal-tokens` requires `create` and calls `createPersonalToken`.
  - `DELETE /personal-tokens/:id` requires `delete` and calls `revokePersonalToken`.
- **`staffRouter`**: mounted at `/personal-tokens`. It applies `getAuth, isAuth, noStore` once with `use`. Its routes are:
  - `GET /` requires `readAll` and calls `listAllPersonalTokens`. The list includes each token's owner.
  - `DELETE /:id` requires `deleteAll` and calls `revokePersonalTokenAsStaff`.

## Relationships
- `@kernel/middlewares/authorizations` (`src/kernel/middlewares/authorizations.ts`) supplies `getAuth`, `isAuth` and `requirePermission`. Every route uses all three.
- `@infrastructure/http/middlewares/cache` (`src/infrastructure/http/middlewares/cache.ts`) supplies `noStore`, applied to every route.
- `controllers/get-personal-tokens`, `get-personal-token`, `post-personal-token` and `delete-personal-token` supply the handlers listed above.
- `module.ts` is a neighbor in the graph. It presumably mounts these routers at the paths noted in the doc comments, but this file doesn't show that.

## Notes
- The routes use `isAuth` (a session), not `isAuthOrOwnerToken`. The module doc says a token never manages tokens. It also says no rule except `create` can be held by a token anyway.
- The `account` routes repeat the middleware chain on each route. The `staff` routes share it through `router.use`.
- Middleware order is `getAuth, isAuth, noStore`, then the permission check, then the controller.
- The module doc points to `docs/modules/personal-tokens.md#routes` for more detail.
