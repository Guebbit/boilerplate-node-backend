---
source: src/modules/personal-tokens/controllers/get-personal-token.ts
source_sha256: 2bf6ba95cac0d354ee337ae0c200a95c3e12ca6b365c6700c9e23b9271408a56
context_sha256: 0aa93b6d67801d05ba0059f18da15cbc34b5af4aeaf44b9e5ae05428e63ccd43
generated_at: 2026-12-25T00:26:49.015648+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/controllers/get-personal-token.ts

## Purpose
Express controller for `GET /account/personal-tokens/:id`. It returns one of the caller's own personal tokens, without its secret. Malformed ids, unknown ids, another person's tokens and another tenant's tokens all answer 404.

## Key elements
- `getPersonalToken(request, response)`: the only export. It does the following:
  1. Validates the `:id` param with `requireId`, using the `generic.error-item-gone` not-found message. If validation fails, it returns an already-resolved promise.
  2. Calls `personalTokensService.getOwn(id, tenantCallerContextOf(request))`.
  3. If `refused(response, result)` handles the result, it stops there. Otherwise it sends `successResponse<PersonalToken>(response, result.data, 200)`.
  4. Any rejection goes to `catchAs(response, 'getPersonalToken')`.

## Relationships
- `src/infrastructure/http/ids.ts`: `requireId` parses and validates the route id, and writes the 404 response itself when the id is bad.
- `src/infrastructure/http/request.ts`: `tenantCallerContextOf` builds the tenant and caller context passed to the service.
- `src/infrastructure/http/controller.ts`: `refused` writes the response for a failed service result. `catchAs` is the error handler for rejected promises.
- `src/infrastructure/http/response.ts`: `successResponse` formats the 200 reply.
- `src/modules/personal-tokens/services/index.ts`: the `personalTokensService` imported from `../services`, whose `getOwn` method does the lookup.
- `src/types/index.ts`: provides the `PersonalToken` type for the response payload.
- `src/modules/personal-tokens/routes.ts`: this is where the handler is expected to be mounted for the route above. The file itself does not show that wiring.

## Notes
- The controller has no ownership or tenant logic. It relies on the service result and on `refused` to produce the 404s.
- It returns a promise in every path, so callers can chain on it.
