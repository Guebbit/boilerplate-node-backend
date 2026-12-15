---
source: src/modules/account/controllers/get-account.ts
source_sha256: 6f46e6aef083bd4795178c7509a2d9c75a3b7aeec467ee374d604bcc7680bb7c
context_sha256: 5a36d0f5e612c268c8035dd95a9951736cde524e1e10917ea8ec46f84b55e766
generated_at: 2026-12-14T11:10:53.517392+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/get-account.ts

## Purpose
`GET /account` controller: a thin HTTP adapter over `accountService.getOwnProfile`. It returns the authenticated user's full profile, read fresh from the users collection, rather than echoing the JWT. The token only carries id/email/username/admin, so echoing it would drop `verifiedAt` and `locale`, which the client needs. The response also includes the caller's abilities and idle clock, so a signed-in reload needs no second call.

## Key elements
- `getAccount(request, response): void`: the only export, an Express handler.
  - Responds `401` if `request.authContext` is missing.
  - Calls `accountService.getOwnProfile(authContext.id, callerContextOf(request))`.
  - Responds `401` if no user is returned. A valid token whose row is gone is treated as a dead session, not a server fault.
  - Otherwise calls `setEtag(response, user)`, builds the view with `accountViewOf(user, authContext)`, and sends it with `successResponse<AccountView>`.
  - Any rejection goes to `catchAs(response, 'getAccount')`.

## Relationships
- `src/infrastructure/http/response.ts`: provides `rejectResponse` (401s) and `successResponse` (success body).
- `src/infrastructure/http/request.ts`: `callerContextOf` derives the caller context passed to the service.
- `src/infrastructure/http/controller.ts`: `catchAs` is the error handler for the promise chain.
- `src/infrastructure/http/preconditions.ts`: `setEtag` sets the ETag header from the loaded user.
- `src/modules/account/services/index.ts`: exports `accountService`, whose `getOwnProfile` loads the user.
- `src/modules/account/session/account-view.ts`: `accountViewOf` assembles the `AccountView` from the user and auth context.
- `src/types/index.ts`: supplies the `AccountView` type.
- `src/modules/account/routes.ts`: the route module that registers this handler (inferred from the graph; the registration isn't visible in this file).

## Notes
- The handler uses a promise chain (`.then` / `.catch`) instead of `async`. It returns `void`, and errors are handled by `catchAs`.
- The role comes from the already-resolved `authContext`. It was read from the membership store at token verification, so there is no second lookup here.
- The ETag's edit part is the stored document's revision, which a role change moves (see `src/modules/users/services/update.ts`). The body part moves on every read because of `lastActiveAt`, which `no-store` makes harmless.
