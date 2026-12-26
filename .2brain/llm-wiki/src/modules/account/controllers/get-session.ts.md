---
source: src/modules/account/controllers/get-session.ts
source_sha256: 1999cb73e6e1ba9cb1852742ae51b60480f202eb100da18517d14afa99afe93a
context_sha256: 26d1e7b0ac2dbbcad990c42d532ea070df69c04b383dccae1cc3a1317a7eb622
generated_at: 2026-12-24T23:52:20.725884+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/get-session.ts

## Purpose
Express controller for `GET /account/sessions/:sessionId`. It is a thin HTTP adapter that returns one of the caller's own live sessions by delegating to `accountService.sessionGet`.

## Key elements
- `getSession(request, response)`: the only export.
  - Reads the caller's `id` from `request.authContext!`.
  - Validates `:sessionId` with `requireId`. If validation fails, `requireId` has already responded, so the controller returns `Promise.resolve()`.
  - Calls `accountService.sessionGet(id, sessionId, request)`.
  - If the service returns a falsy value, it responds 404 with `t('account.sessions.not-found')`.
  - Otherwise it responds with `successResponse<Session>(response, session)`.
  - Rejections are handled by `catchAs(response, 'getSession')`.

## Relationships
- `src/infrastructure/http/ids.ts`: supplies `requireId`, which is configured with a not-found message key and the param name `sessionId`.
- `src/infrastructure/http/response.ts`: supplies `rejectResponse` (404 path) and `successResponse` (200 path).
- `src/infrastructure/http/controller.ts`: supplies `catchAs`, which turns promise errors into responses.
- `src/infrastructure/i18n/index.ts`: supplies `t`, which translates the not-found message. `src/infrastructure/i18n/context.ts` is a graph neighbor, but this file doesn't use it directly.
- `src/modules/account/services/index.ts`: supplies `accountService`, whose `sessionGet` does the lookup.
- `src/types/index.ts`: supplies the `Session` type.
- `src/modules/account/routes.ts`: mounts this controller on the route.

## Notes
- Another user's session, an ended session, an invented id and a malformed id all return the same 404 (`account.sessions.not-found`). This avoids leaking whether a session exists.
- The controller assumes `request.authContext` is set. The code comment says the `isAuthOrOwnerToken` middleware guarantees it, hence the non-null assertion.
- The function is not `async`. It returns a promise chain, and it returns a resolved promise on the early-exit path.
