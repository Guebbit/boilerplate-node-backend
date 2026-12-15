---
source: src/modules/account/controllers/post-email-change.ts
source_sha256: ff8d4d0fed3c5391406449571174e4a82c3922cf7a67b3f03e9dd4dc33d349be
context_sha256: 5a36d0f5e612c268c8035dd95a9951736cde524e1e10917ea8ec46f84b55e766
generated_at: 2026-12-14T11:11:45.909830+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-email-change.ts

## Purpose
Express controller for `POST /account/email-change`. It is a thin HTTP adapter over `accountService.requestEmailChange`: it validates the body, calls the service, and replies with the account view. The mails and pending-state handling belong to the service.

## Key elements
- `postEmailChange(request, response)`: the only export. Its flow:
  1. Reads `request.authContext!`, which is assumed to be set already.
  2. Validates `request.body` against `RequestEmailChangeBody` (imported from `@api/schemas.zod`) via `parseBody`. On failure it returns early. Per the source comment, a missing or malformed address is a 422.
  3. Calls `accountService.requestEmailChange(authContext.id, parsed.email, callerContextOf(request))`.
  4. If `refused(response, result)` is true, it stops, since the refusal has been handled there.
  5. Otherwise it calls `answerAsResource(response, result.data, '/account')`. The source comment says this answers as `GET /account` would, with the account's new tag (RFC 9110 §8.8.3).
  6. Builds a view with `accountViewOf(result.data, authContext)` and sends it with `successResponse<AccountView>`.
  7. Errors are routed through `catchAs(response, 'postEmailChange')`.

## Relationships
- `src/infrastructure/http/controller.ts`: provides `parseBody`, `refused` and `catchAs`, which handle body validation, service refusals and error mapping.
- `src/infrastructure/http/preconditions.ts`: provides `answerAsResource`, which attaches resource/validator semantics for `/account` to the response.
- `src/infrastructure/http/request.ts`: provides `callerContextOf`, which extracts the caller context passed to the service.
- `src/infrastructure/http/response.ts`: provides `successResponse`, which writes the success body.
- `src/modules/account/routes.ts`: mounts this handler. The step-up guard there runs before the controller, unconditionally.
- `src/modules/account/services/index.ts`: provides `accountService`, which performs the email-change request.
- `src/modules/account/session/account-view.ts`: provides `accountViewOf`, which builds the `AccountView` from the account data and auth context. It is async.
- `src/types/index.ts`: provides the `AccountView` type.

## Notes
- The controller does not enforce step-up authentication itself. It relies on the route-level guard in `routes.ts`.
- It uses the non-null assertion `request.authContext!`, so it assumes upstream auth middleware has populated it.
- It returns early with no value after `parseBody` or `refused` fails, so those helpers are responsible for writing the response.
