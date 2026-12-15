---
source: src/modules/api-keys/controllers/post-api-key.ts
source_sha256: 9a22bcfac8c46e15be6275ab0b43f417aa90066a9b7705176e7f768f780f4910
context_sha256: 12d3625b695e9ac946fe722d31e46149b73a8ac35778557e11c8aa595843b2a6
generated_at: 2026-12-14T11:44:56.638745+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/controllers/post-api-key.ts

## Purpose
Express controller for `POST /api-keys`. It validates the request body, asks the API keys service to mint a credential, and returns a `201 Created` response with a `Location` path to the new key.

## Key elements
- `mintApiKey(request, response)` is the only export, and it is the request handler.
  - It validates `request.body` with `parseBody(CreateApiKeyBody, ...)`. `CreateApiKeyBody` is imported from `@api/schemas.zod`. If validation fails, the handler returns early.
  - It calls `apiKeysService.mintApiKey(body, tenantCallerContextOf(request))`.
  - If `refused(response, result)` reports that the service refused the request, it returns early.
  - Otherwise it calls `createdResponse<ApiKeyCreated>(response, result.data, "/api-keys/<id>")`.
  - Any rejection is handled by `.catch(catchAs(response, 'createApiKey'))`.

## Relationships
- `src/infrastructure/http/controller.ts` provides `parseBody`, `refused` and `catchAs`. These handle body validation, service-refusal responses and error mapping.
- `src/infrastructure/http/request.ts` provides `tenantCallerContextOf`, which builds the tenant/caller context from the request for the service call.
- `src/infrastructure/http/response.ts` provides `createdResponse`, which builds the success response.
- `src/modules/api-keys/services/index.ts` provides `apiKeysService`, which does the minting.
- `src/types/index.ts` provides the `CreateApiKeyRequest` and `ApiKeyCreated` types.
- `src/modules/api-keys/routes.ts` is a graph neighbor. This file only exports the handler, so the route wiring presumably lives there. That wiring is not visible here.

## Notes
- Per the doc comment, `permissions` must be a subset of the caller's own permissions, and each one must be usable by a key. The service answers 422 naming the offending keys when this is violated. The controller does not check this itself.
- The handler is not `async`. It returns the promise chain, or `undefined` on the early returns.
- The error label passed to `catchAs` is `'createApiKey'`, which differs from the handler name `mintApiKey`.
