---
source: src/modules/api-keys/routes.ts
source_sha256: c696d00d519366eaf53298ab2219c7391db549b33c8fe4f7b4519e2224fd0f4a
context_sha256: 94ed39082221143fb185447aa7d7abda5b3783e2ef0991f11096e907b65892cb
generated_at: 2026-12-14T11:46:13.157778+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/routes.ts

## Purpose
Defines the Express router for the `/api-keys` admin surface. It exposes list, read, mint and revoke operations for API keys, each guarded by an `<action>:ApiKey` permission rule. All routes require a human session. The credentials this module mints are meant to be presented to other routes, never to these.

## Key elements
- `router`: the exported Express `Router`.
- `router.use(getAuth, isAuth)`: applies session authentication to every route in the router.
- `GET /`: requires `read` on `ApiKey` and calls `listApiKeys`. Secrets are never returned.
- `GET /:id`: requires `read` on `ApiKey` and calls `getApiKey`. The secret is never returned.
- `POST /`: requires `create` on `ApiKey` and calls `mintApiKey`.
- `DELETE /:id`: requires `delete` on `ApiKey` and calls `revokeApiKey`.

## Relationships
- `src/kernel/middlewares/authorizations.ts` provides `getAuth`, `isAuth` and `requirePermission`. This file uses all three.
- `src/modules/api-keys/controllers/get-api-keys.ts`, `src/modules/api-keys/controllers/get-api-key.ts`, `src/modules/api-keys/controllers/post-api-key.ts` and `src/modules/api-keys/controllers/delete-api-key.ts` supply the handlers `listApiKeys`, `getApiKey`, `mintApiKey` and `revokeApiKey`.
- `src/modules/api-keys/module.ts` is a graph neighbor. The router's `router` export is presumably what the module wires up, but this file doesn't show that.

## Notes
- The router uses `isAuth` rather than `isAuthOrCredential` on purpose. Nothing here reads `authContext`, so it would qualify mechanically. It is excluded because a credential that can mint credentials would never need rotating. Issuing and revoking keys therefore stays a human, session-authenticated act, so an API key cannot be used to call these routes.
- Authentication runs first through `router.use`. Each route then adds its own `requirePermission` check.
