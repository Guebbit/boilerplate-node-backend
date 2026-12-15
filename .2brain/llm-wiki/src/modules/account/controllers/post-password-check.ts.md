---
source: src/modules/account/controllers/post-password-check.ts
source_sha256: c0926986c0f6b1bf298dac8df087c82ee94d4cfc9b685031d2c800c3d7b76cfb
context_sha256: 11cb72e927e937955e109349d1744173271ace81a9f23e973b8f8dba2c9a7e5a
generated_at: 2026-12-14T11:12:27.939708+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-password-check.ts

## Purpose
Express controller for `POST /account/password/check`. It tells a client whether a candidate password appears in known breaches. The endpoint is advisory only and unauthenticated, because signup needs it before an account exists. It never blocks anything. The four password-SET paths stay the real gate and re-check server-side whatever this endpoint returns.

## Key elements
- `postPasswordCheck(request, response)` is the only export. Its flow:
  1. Validate `request.body` against `CheckPasswordBreachedBody` (from `@api/schemas.zod`) using `parseBody`. If parsing fails it returns early, because `parseBody` is passed `response`.
  2. Call `checkPasswordBreach(parsed.password)`.
  3. Send the result with `successResponse<PasswordCheck>`.
  4. Route any rejection through `catchAs(response, 'postPasswordCheck')`.

## Relationships
- `src/infrastructure/http/controller.ts` provides `parseBody` (body validation) and `catchAs` (error handling labelled with the handler name).
- `src/infrastructure/http/response.ts` provides `successResponse`, which formats the success reply.
- `src/modules/account/services/breached-passwords/index.ts` provides `checkPasswordBreach`, which does the actual breach lookup.
- `src/types/index.ts` provides the `PasswordCheck` type for the response payload (imported as `@types`).
- `src/modules/account/routes.ts` is the neighbor that wires this handler to the route.

## Notes
- The handler returns a promise chain rather than using `async`/`await`.
- Its result must not be trusted as enforcement. Every password-set path re-checks independently.
