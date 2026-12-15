---
source: src/modules/users/controllers/post-user.ts
source_sha256: 4bdec9d14f87fa7a11af77479623bb3cd12a3a0c9cf0fb50ce3092902aa5cb6d
context_sha256: 5ba952a359ecb88dbee2fef4797f9a0dc9f738304c06b603662dd259610caa59
generated_at: 2026-12-14T12:17:31.593566+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/controllers/post-user.ts

## Purpose
Express controller for `POST /users` (staff create). It validates the request body against the contract schema, creates the user through the user service (optionally with an uploaded image), and responds `201` with the new `User` contract. The update half lives in `update-user.ts`.

## Key elements
- **`createUser(request, response)`**: the only export, an Express handler. `request.body` may be `CreateUserRequest`, `CreateUserRequestMultipart`, or `undefined`.
  1. Parses the input with `parseBody`, using the contract's `CreateUserBody` schema extended so `locale` goes through `wellFormedLocale`. The input comes from `readInput(request, { surface: 'create', booleans: ['active'] })`, which decodes multipart string booleans. If parsing fails, `parseBody` has already answered 422 and the handler returns.
  2. Calls `writeWithUploadedImage(request, undefined, image => ...)`, where the callback calls the user service's `create` with the parsed body, `role`, `active`, the image fields and `callerContextOf(request)`.
  3. If `result.success` is false, it calls `rejectResponse(response, result.status, result.errors)`.
  4. On success it calls the user service's `toUserContract` with `result.data` and the caller. It then calls `answerAsResource(response, contract, location)` and `createdResponse<User>(response, contract, location)`, with `location` set to `/users/${contract.id}`.
  5. Any thrown error goes to `rejectDatabaseError(response, 'createUser', error)`.

## Relationships
- `src/infrastructure/http/controller.ts` supplies `parseBody`, which validates the body and sends the 422 itself.
- `src/infrastructure/http/request.ts` supplies `readInput` and `callerContextOf`.
- `src/infrastructure/http/uploads.ts` supplies `writeWithUploadedImage`, which merges the server-decided image fields into the create call. It claims the upload when the write succeeds.
- `src/infrastructure/http/schemas.ts` supplies `wellFormedLocale`.
- `src/infrastructure/http/response.ts` supplies `rejectResponse` and `createdResponse`.
- `src/infrastructure/http/preconditions.ts` supplies `answerAsResource`, which sets the entity tag and resource location.
- `src/infrastructure/http/errors.ts` supplies `rejectDatabaseError`.
- `src/modules/users/services/index.ts` supplies `userService`, used to create the user and to convert the result to the `User` contract.
- `src/types/index.ts` supplies `CreateUserRequest`, `CreateUserRequestMultipart` and `User`.
- `src/modules/users/routes.ts` is the neighbor that would register this handler. That wiring is not shown in this file.
- `src/infrastructure/adapters/logger.ts` is a graph neighbor, but this file has no visible use of it.

## Notes
- Only the parsed output of the strict schema reaches the service's `create`. Undeclared keys give a 422 instead of becoming columns. This stops operators from setting `verifiedAt`, `analyticsConsent` or an unencrypted `phone`.
- Image fields are added only after validation, because the server decides them.
- `toUserContract` selects only the `User` contract's fields, so the hashed password and tokens never reach the response. The role is read fresh from the membership just written, because the document holds no role.
- Express 5 leaves `request.body` undefined when no parser matches the content-type. Multer does not fill it in for non-multipart bodies.
- After a 422 from `parseBody`, a close hook deletes the upload.
- Further docs: `docs/modules/users.md#creating-with-a-role` and `docs/understand/request-input.md#the-rules-behind-the-table`.
