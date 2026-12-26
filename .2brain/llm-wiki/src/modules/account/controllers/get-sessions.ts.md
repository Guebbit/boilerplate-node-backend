---
source: src/modules/account/controllers/get-sessions.ts
source_sha256: 1651ea99db83f542a79771e5afd4cafc786fcf56e37e29716d6d9e37db7c52ad
context_sha256: 2762aeede3e8901f4483dadde9ed0f1d5d261dd9322497b5c7a57d0b67c2b5a7
generated_at: 2026-12-24T23:52:28.717035+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/get-sessions.ts

## Purpose
Controller for `GET /account/sessions`. It is a thin HTTP adapter that returns the caller's live sessions by delegating to `accountService.sessionsList`.

## Key elements
- `getSessions(request, response)` is the only export. It reads the user `id` from `request.authContext!`. It calls `accountService.sessionsList(id, request)`. On success it sends `{ sessions }` through `successResponse<SessionsResponse>`. Any failure goes to `catchAs(response, 'listSessions')`.

## Relationships
- `src/infrastructure/http/response.ts` provides `successResponse`, which writes the typed success payload.
- `src/infrastructure/http/controller.ts` provides `catchAs`, which handles errors under the label `'listSessions'`.
- `src/modules/account/services/index.ts` exports `accountService`. Its `sessionsList` does the real work. The file's doc comment says the rules for which rows count as a session, and for keeping credentials out of the response, belong to the service layer rather than this controller.
- `src/types/index.ts` supplies the `SessionsResponse` type, imported via the `@types` alias.
- `src/modules/account/routes.ts` is the neighbor that wires this handler to the route.

## Notes
- `request.authContext!` is a non-null assertion. It relies on the `isAuthOrOwnerToken` middleware having run first, so the handler fails if it is mounted without that middleware.
- The whole `request` is passed to the service so it can mark which session is `current`.
