---
source: src/modules/users/routes.ts
source_sha256: 76fd87dbde07f3d2a7b6e35b4d69023ed4b8164fbd330fba4bfc4710122a34c2
context_sha256: 08792d92a2baaf3af4aa6cc0010ca084c3dd90eefab2b7152ab575060a2ca66d
generated_at: 2026-12-14T12:20:47.838920+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/routes.ts

## Purpose
Defines the admin-only `/users` Express router. It covers search, list, read, create, replace, update, delete, restore, activate/deactivate and hard-delete. Each route applies its own permission check, cache headers, upload handling and fresh-auth rules before it reaches a controller.

## Key elements
- `router`: the exported Express `Router`. It first applies `getAuth` and `isAuthOrCredential` to every route, so both sessions and `sk_...` API keys can reach it.
- `changesPowers(request)`: a predicate for `requireFreshAuthWhen`. It returns true only if the caller holds `assign:Role` and the body sets a `role` or `active` is `false` (or the string `'false'`).
- `switchesAccount(request)`: a predicate that returns true whenever the caller holds `assign:Role`.
- Routes (permission in parentheses):
  - `POST /search` (read): `noStore`, `getUsers`.
  - `GET /` (read): `privateNoCache`, `getUsers`.
  - `POST /` (create): `uploadLimiter`, image upload, fresh auth at the `'critical'` tier when `changesPowers`, then `createUser`.
  - `GET /:id` (read): `privateNoCache`, `getUserItem`.
  - `PUT /:id` (update): `uploadLimiter`, image upload, `replaceUser`.
  - `PATCH /:id` (update): `uploadLimiter`, image upload, `updateUser`.
  - `DELETE /:id` (delete): `deleteUsers`. It does a soft delete unless `?hardDelete=true`.
  - `POST /:id/activate` and `POST /:id/deactivate` (ban): fresh auth at the `'critical'` tier when `switchesAccount`, then `postActivate` or `postDeactivate`.
  - `POST /:id/restore` (delete): `restoreUsers`.
  - `DELETE /:id/hard` (delete): `routeFlag('hardDelete')`, then `deleteUsers`.

## Relationships
- `src/kernel/middlewares/authorizations.ts` supplies `getAuth`, `isAuthOrCredential`, `requirePermission` and `requireFreshAuthWhen`.
- `src/kernel/ability.ts` supplies `holds`, which the two predicates use to check `assign:Role`.
- `src/infrastructure/http/middlewares/cache.ts` supplies `noStore` and `privateNoCache`.
- `src/infrastructure/http/middlewares/rate-limit.ts` supplies `uploadLimiter`.
- `src/infrastructure/http/middlewares/upload.ts` supplies the `upload` middleware, whose `image()` handler is used on create, replace and update.
- `src/infrastructure/http/middlewares/route-flag.ts` supplies `routeFlag`, used only by `DELETE /:id/hard`.
- Controllers in `src/modules/users/controllers/`:
  - `get-users.ts`: `getUsers`
  - `get-user.ts`: `getUserItem`
  - `post-user.ts`: `createUser`
  - `update-user.ts`: `replaceUser` and `updateUser`
  - `delete-users.ts`: `deleteUsers`
  - `post-user-restore.ts`: `restoreUsers`
  - `post-user-activation.ts`: `postActivate` and `postDeactivate`
- `src/modules/users/module.ts` is a graph neighbor, and `src/modules/users/tests/unit/routes.test.ts` tests this router. This file doesn't show how either uses it.

## Notes
- There is no router-wide permission key. Each route names its own, because one shared key would have made roles like `manager` (reads) and `support` (reads and updates) unreachable.
- `POST /search` is registered before `/:id` so that "search" isn't read as an id.
- No response here is cached in Redis. Search and POST answers use `noStore`. Reads use `privateNoCache`, so only the browser may keep a copy, and it revalidates every time.
- `changesPowers` reads `request.body`, so `requireFreshAuthWhen(changesPowers, ...)` must come after the image upload middleware. That middleware fills the body for multipart requests, and the body is read before validation turns the string into a boolean.
- A caller without `assign:Role` is never asked for fresh auth. The service refuses them with an audited 403 `ROLE_MANAGEMENT_REQUIRED`. Role changes on existing accounts go through a separate `assign-role` endpoint, which requires fresh auth on every call.
- Activate and deactivate both use the `ban` permission. Each answers 409 if the account is already in the requested state.
- `DELETE /:id/hard` does the same thing as `DELETE /:id?hardDelete=true`, with the flag set by `routeFlag` instead of the query string.
- The restore route uses the `delete` permission.
- No controller reads `authContext`.
