---
source: src/modules/admin-key/routes.ts
source_sha256: 4edb1bad922ada52d3d13e6b500447e577c6f7ebfccbbc39d8a481aa4e9e3ba1
context_sha256: 4cb301d38f5f2e6f5331e69ebd957e07b70d8f9e63a75fa0f79384d03472f0bc
generated_at: 2026-12-14T08:11:11.251443+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/admin-key/routes.ts

## Purpose
Defines the Express route table for the `admin-key` module. It exposes a single authenticated read so a client can check whether the server accepts a given key, without touching any other module's data.

## Key elements
- `router`: the exported Express `Router` for the module's endpoint.
- `GET /`: runs the middleware chain `getAuth`, then `isAuth`, then a handler that calls `noContentResponse(response)`. The result is 204 when the key is accepted and 401 otherwise. `isAuth` does the refusing, so the handler only runs once the bearer has been accepted.

## Relationships
- `src/kernel/middlewares/authorizations.ts`: supplies `getAuth` and `isAuth`, the guards placed ahead of the handler.
- `src/infrastructure/http/response.ts`: supplies `noContentResponse`, used to send the 204.
- `src/modules/admin-key/module.ts`: a neighbor in the dependency graph. This file doesn't import it, and the path it is mounted at isn't visible here.

## Notes
- The handler ignores the request (`_request`). All the logic is in the auth middlewares.
- The module header points to `docs/modules/admin-key.md#routes` for further documentation.
