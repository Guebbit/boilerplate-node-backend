---
source: src/modules/personal-tokens/controllers/post-personal-token.ts
source_sha256: 7075653ef214c71d4e06b126e6453da5ca79744deb3fd890e903c12b5f674e22
context_sha256: 0c561608b081ba0d18c42658f52a9c7900294da7d52231544907410ed923659a
generated_at: 2026-12-25T00:27:03.933818+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/controllers/post-personal-token.ts

## Purpose
Express controller for `POST /account/personal-tokens`. It validates the request body, asks the personal-tokens service to create a token for the authenticated caller, and replies with a "created" response.

## Key elements
- `createPersonalToken(request, response)`: the only export.
  - Parses `request.body` with the `CreatePersonalTokenBody` zod schema through `parseBody`. If parsing fails, it returns early.
  - Calls `personalTokensService.create(body, tenantCallerContextOf(request))`.
  - If `refused(response, result)` handles the result, it stops. Otherwise it calls `createdResponse<PersonalTokenCreated>` with `result.data` and the location `/account/personal-tokens/{id}`.
  - Rejections go to `.catch(catchAs(response, 'createPersonalToken'))`.

## Relationships
- `src/infrastructure/http/controller.ts`: supplies `parseBody` (body validation), `refused` (turns a refused service result into a response) and `catchAs` (error handler labelled with the controller name).
- `src/infrastructure/http/request.ts`: `tenantCallerContextOf` builds the caller context from the request and passes it to the service.
- `src/infrastructure/http/response.ts`: `createdResponse` sends the success response with the new resource's location.
- `src/modules/personal-tokens/services/index.ts`: exports `personalTokensService`, whose `create` method holds the business logic.
- `src/types/index.ts`: provides the `CreatePersonalTokenRequest` and `PersonalTokenCreated` types.
- `src/modules/personal-tokens/routes.ts`: a graph neighbor of this file. The file itself doesn't show how the controller is wired to the route.

## Notes
- The doc comment says `isAuth` runs before this controller, so the auth context, including the session epoch the service re-checks, is already present.
- Per the doc comment, the requested `permissions` must be rules the caller holds and that a token can hold. Otherwise the service answers 422 naming the refused ones, and the controller relays that through `refused`.
- Validation and permission checks are not done in the controller. It only parses the body and delegates to the service.
