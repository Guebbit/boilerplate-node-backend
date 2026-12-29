---
source: src/modules/personal-tokens/controllers/get-personal-token-options.ts
source_sha256: 6fee27f6102ed8f62f98f7062f57322152eb2f12e4f28881e182b6850d6194e0
context_sha256: 254a7f7d8cc8d363e8fef7f1de67394ae5d5b2b3446c524a27374f20802dd8d4
generated_at: 2026-12-29T06:32:11.448560+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/controllers/get-personal-token-options.ts

## Purpose
Express controller for `GET /account/personal-tokens/options`. It reports what a new personal token may hold for the current caller: the permissions a creation request would accept now, and the latest allowed expiry date.

## Key elements
- `getPersonalTokenOptions(request, response)`: the only export. It builds a tenant caller context from the request. It passes that context to `personalTokensService.creationOptions(...)`. It sends the result with `successResponse<PersonalTokenOptions>`.

## Relationships
- `src/infrastructure/http/request.ts`: provides `tenantCallerContextOf`, which turns the Express `Request` into the caller context the service takes.
- `src/infrastructure/http/response.ts`: provides `successResponse`, which writes the typed success response.
- `src/modules/personal-tokens/services/index.ts`: provides `personalTokensService`. Its `creationOptions` method computes the options, and the controller has no logic of its own.
- `src/types/index.ts`: provides the `PersonalTokenOptions` type, imported through the `@types` alias. It is the response payload type.
- `src/modules/personal-tokens/routes.ts`: the route module that wires this handler to the endpoint. The handler itself does not reference the route.

## Notes
- The handler is a thin pass-through. Permission and expiry rules are in the service, not here.
- The handler is synchronous. It returns `successResponse(...)` directly and does not `await` anything.
- The options depend on the caller, since the tenant caller context is passed to the service. The docstring says the permissions are those accepted "from this caller now".
