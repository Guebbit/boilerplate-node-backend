---
source: src/modules/users/routes.ts
source_sha256: 68c30a71a805c0825b05144a55f3d9f1008f04d5fa6d7ea73b768ec87db156a1
context_sha256: 08792d92a2baaf3af4aa6cc0010ca084c3dd90eefab2b7152ab575060a2ca66d
generated_at: 2026-12-25T00:34:45.608499+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/routes.ts

## Purpose
Defines the admin-only `/users` Express router: search, list, item read, create, replace/patch, soft and hard delete, restore, and activate/deactivate. It wires each route to its permission check, upload/rate-limit middleware, cache headers and controller.

## Key elements
- `router`: the exported Express `Router`. It applies `getAuth` and `isAuthOrCredential` to every route, so session users, `sk_` API keys and `pat_` personal tokens can all reach it.
- `changesPowers(request)`: a predicate for `requireFreshAuthWhen`. It returns true only when the caller holds `assign:Role` and the body sets a `role` or `active` is `false` or `'false'`.
- `switchesAccount(request)`: a predicate that returns true when the caller holds `assign:Role`. It guards activate and deactivate.
- Routes, each with its own `requirePermission` key:

| Route | Permission | Extras | Controller |
|---|---|---|---|
| `POST /search` | `read:User` | `noStore` | `getUsers` |
| `GET /` | `read:User` | `privateNoCache` | `getUsers` |
| `POST /` | `create:User` | `uploadLimiter`, `upload.image()`, fresh-auth `critical` when `changesPowers` | `createUser` |
| `GET /:id` | `read:User` | `privateNoCache` | `getUserItem` |
| `PUT /:id` | `update:User` | `uploadLimiter`, `upload.image()` | `replaceUser` |
| `PATCH /:id` | `update:User` | `uploadLimiter`, `upload.image()` | `updateUser` |
| `DELETE /:id` | `delete:User` | none | `deleteUsers` |
| `POST /:id/activate` | `ban:User` | fresh-auth `critical` when `switchesAccount` | `postActivate` |
| `POST /:id/deactivate` | `ban:User` | fresh-auth `critical` when `switchesAccount` | `postDeactivate` |
| `POST /:id/restore` | `delete:User` | none | `restoreUsers` |
| `DELETE /:id/hard` | `delete:User` | `routeFlag('hardDelete')` | `deleteUsers` |

## Relationships
- `src/kernel/middlewares/authorizations.ts` supplies `getAuth`, `isAuthOrCredential`, `requirePermission` and `requireFreshAuthWhen`.
- `src/kernel/ability.ts` supplies `holds`, which the two fresh-auth predicates use.
- `src/infrastructure/http/middlewares/rate-limit.ts` supplies `uploadLimiter`.
- `src/infrastructure/http/middlewares/upload.ts` supplies the `upload` middleware, whose `image()` handler is used on create, replace and patch.
- `src/infrastructure/http/middlewares/cache.ts` supplies `noStore` and `privateNoCache`.
- `src/infrastructure/http/middlewares/route-flag.ts` supplies `routeFlag`, used only on the hard-delete path.
- Controllers in `src/modules/users/controllers/` (`get-users.ts`, `get-user.ts`, `post-user.ts`, `update-user.ts`, `delete-users.ts`, `post-user-restore.ts`, `post-user-activation.ts`) handle the requests.
- `src/modules/users/module.ts` and `src/modules/users/tests/unit/routes.test.ts` are the module wiring and the unit tests for this file. Neither is visible in this file's content.

## Notes
- Route order matters: `POST /search` is registered before the `/:id` routes so "search" isn't taken as an id.
- Responses are never Redis-cached. The comments say an admin-only answer must not sit in a shared cache (RFC 9111 §3.5). `GET` routes use `privateNoCache`, which lets the browser keep a copy but revalidate it every time. `POST` routes use `noStore`.
- `upload.image()` must run before `requireFreshAuthWhen(changesPowers, ...)` on create. For multipart requests it populates `request.body`, which `changesPowers` reads before validation turns strings into booleans. This is why `active` is also compared to `'false'`.
- Fresh-auth is demanded only of callers who hold `assign:Role`. Other callers are left to the service, which refuses with an audited 403 `ROLE_MANAGEMENT_REQUIRED`. This applies to `changesPowers` per its comment. `switchesAccount` also checks `assign:Role`, and the comment says a moderator who deactivates a customer is never asked.
- There is no router-wide permission. Each route names its own key, so roles such as `manager` (reads) and `support` (reads and updates) can each reach the routes they need.
- `DELETE /:id` is a soft delete unless `?hardDelete=true`. `DELETE /:id/hard` does the same operation with the flag set through `routeFlag('hardDelete')`. Restore is a separate `POST`, and a second `DELETE` does not undo a soft delete.
- Activate and deactivate ride the `ban:User` permission and each answers 409 if the account is already in that state.
- Role changes on existing accounts go through a separate `assign-role` endpoint, which is not defined here.
