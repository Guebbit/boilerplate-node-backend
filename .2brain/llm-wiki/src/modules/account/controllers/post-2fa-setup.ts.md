---
source: src/modules/account/controllers/post-2fa-setup.ts
source_sha256: 7158c96635c6a4e097890913a07e84200b8a969a5dcba11b04c1891e485aa7d4
context_sha256: 47a64b4a4a9f75a4b86488cef2ed60755b2170206a6d0efc5ac0601e0a8ec293
generated_at: 2026-12-14T11:11:33.574499+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-2fa-setup.ts

## Purpose
Express controller for `POST /account/2fa/methods/{method}/setup`. It is a thin HTTP adapter that validates the request and delegates to `twoFactorService.setupTwoFactorMethod` to start (or restart) enrollment of one two-factor method.

## Key elements
- `post2faSetup(request, response)` is the exported handler, and it does the following:
  - Reads the account `id` from `request.authContext!`.
  - Validates `request.params` with `SetupTwoFactorMethodParams` via `parseBody`.
  - Validates `request.body ?? {}` with `SetupTwoFactorMethodBody` via `parseBody`. The body is optional because the account's first factor sends none.
  - Calls `twoFactorService.setupTwoFactorMethod(id, parsed.method, body.code, callerContextOf(request))`.
  - On `result.success === false`, replies with `rejectResponse(response, result.status, result.errors)`. Otherwise it replies with `successResponse<TwoFactorSetup>(response, result.data)`.
  - Passes unexpected rejections to `catchAs(response, 'post2faSetup')`.

## Relationships
- `@infrastructure/http/controller` (`src/infrastructure/http/controller.ts`) provides `parseBody` (schema validation that writes the error response itself) and `catchAs` (error handler).
- `@infrastructure/http/request` (`src/infrastructure/http/request.ts`) provides `callerContextOf`, which builds the caller context passed to the service.
- `@infrastructure/http/response` (`src/infrastructure/http/response.ts`) provides `successResponse` and `rejectResponse`.
- `../services` (`src/modules/account/services/index.ts`) exports `twoFactorService`, which holds the actual setup logic.
- `@types` (`src/types/index.ts`) supplies the `TwoFactorSetup` type for the success payload.
- `src/modules/account/routes.ts` is a graph neighbor. This file doesn't import it, but per the docblock the route guard requiring fresh critical auth lives outside the controller.

## Notes
- The controller does no authorization itself. The docblock says fresh critical auth comes from the route guard. Once any factor is armed, the service requires a code from one of them, passed as `body.code`. This stops an attacker with a stolen session from planting their own secret.
- Per the docblock, restarting an armed authenticator app keeps the old one armed until the confirm step swaps them. Restarting an armed email method returns 422.
- If `parseBody` fails, the handler returns early, since `parseBody` is expected to have already sent the response.
- `request.authContext!` is a non-null assertion, so the handler assumes auth middleware has already run.
- The param and body schemas (`SetupTwoFactorMethodParams`, `SetupTwoFactorMethodBody`) are imported from `@api/schemas.zod`.
