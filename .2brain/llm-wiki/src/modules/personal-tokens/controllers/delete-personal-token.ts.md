---
source: src/modules/personal-tokens/controllers/delete-personal-token.ts
source_sha256: a50607f66f35ad96640c1aad586b3fdc7454777ff3cc822616911568d87794fc
context_sha256: 90680d4993d0610c30df6e993b40bc821202ccab003568ffdbdc8c1628386fb9
generated_at: 2026-12-25T00:26:39.689232+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/controllers/delete-personal-token.ts

## Purpose
Express controllers for revoking personal tokens. It covers two routes: `DELETE /account/personal-tokens/:id` (the caller revokes their own token) and `DELETE /personal-tokens/:id` (staff revoke any person's token). The file is hand-written, like the `api-keys` revoke, because a revoke is a state change and has no hard-delete counterpart.

## Key elements
- `revokePersonalToken` handles `DELETE /account/personal-tokens/:id`. It calls `personalTokensService.revokeOwn(id, tenantCallerContextOf(request))`. Revoking an already-revoked token still returns 204.
- `revokePersonalTokenAsStaff` handles `DELETE /personal-tokens/:id`. It calls `personalTokensService.revokeAny(id, tenantCallerContextOf(request))`. It is also idempotent, and the token's owner is mailed who revoked it.

Both handlers follow the same flow:
1. `requireId` validates the `:id` param. On failure it responds with the `generic.error-item-gone` not-found message and the handler returns.
2. They call the service method with the tenant caller context.
3. If `refused(response, result)` is true, the handler returns, because the response has already been written.
4. Otherwise they send `noContentResponse` (204).
5. Any rejected promise goes to `catchAs(response, '<handlerName>')`.

## Relationships
- `src/infrastructure/http/ids.ts`: `requireId` parses and validates the route id.
- `src/infrastructure/http/request.ts`: `tenantCallerContextOf` builds the caller context passed to the service.
- `src/infrastructure/http/response.ts`: `noContentResponse` sends the 204.
- `src/infrastructure/http/controller.ts`: `refused` turns a refused service result into an HTTP response. `catchAs` is the error handler, tagged with the handler name.
- `src/modules/personal-tokens/services/index.ts`: provides `personalTokensService`, whose `revokeOwn` and `revokeAny` hold the actual revoke logic.
- `src/modules/personal-tokens/routes.ts`: this is the likely place the two controllers are mounted, though the file itself doesn't show it.

## Notes
- The controllers contain no authorization logic. The own-versus-any distinction comes only from which service method is called.
- The two handlers are almost identical and differ only in the service method and the error label.
