---
source: src/modules/users/controllers/post-user.ts
source_sha256: c7f2c7591c22c6482ba7b944b0c73bf63acf7bb6057c2735c8710eca91c456f7
context_sha256: 46d686ec00448dbcca4a5da9a20d14329064c1c3aa3885d777f63a95cd6516df
generated_at: 2026-12-29T06:34:46.780853+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/controllers/post-user.ts

## Purpose
Express controller for `POST /users` (staff create). It validates the request body against a strict contract schema, creates the user through the user service (optionally with an uploaded image), and answers with the created `User` contract. The update half lives in `update-user.ts`.

## Key elements
- **`createUser(request, response)`** is the only export. The request body type is `CreateUserRequest | CreateUserRequestMultipart | undefined`. Express 5 leaves `body` undefined when no parser matched the content-type.
  - **Validation:** `parseBody` runs `CreateUserBody` extended with `locale: wellFormedLocale(CreateUserBody.shape.locale)`. Its input comes from `readInput(request, { surface: 'create', booleans: ['active'] })`, which decodes multipart string booleans. If parsing fails, `parseBody` has already sent the 422 and the controller returns.
  - **Write:** `writeWithUploadedImage` calls `userService.create({ ...body, role, active, ...image }, callerContextOf(request))`. Image fields are merged in only after validation.
  - **Failure result:** if `result.success` is false, it calls `rejectResponse(response, result.status, result.errors)`.
  - **Success response:** `userService.toUserContract(result.data, caller)` builds the contract. Then `answerAsResource` is called with `/users/<id>` as the location, followed by `createdResponse<User>` with the same location.
  - **Errors:** `EmailTakenError` becomes a 409 with `ERROR_CODES.CONFLICT` and the message `t('users.email-already-used')`. Anything else goes to `rejectDatabaseError(response, 'createUser', error)`.

## Relationships
- **`../services` (`userService`) and `../services/lookups` (`EmailTakenError`):** perform the create, build the contract, and signal duplicate emails.
- **`infrastructure/http/controller` (`parseBody`):** schema validation and the 422 reply.
- **`infrastructure/http/request` (`readInput`, `callerContextOf`):** input decoding and the caller context passed to the service.
- **`infrastructure/http/uploads` (`writeWithUploadedImage`):** wraps the write and claims the upload on success.
- **`infrastructure/http/response` (`rejectResponse`, `createdResponse`):** the reply helpers.
- **`infrastructure/http/preconditions` (`answerAsResource`):** sets the entity tag and resource headers for the new user.
- **`infrastructure/http/errors` (`rejectDatabaseError`):** fallback error handling.
- **`infrastructure/http/schemas` (`wellFormedLocale`):** locale refinement.
- **`infrastructure/i18n` (`t`):** the localized email-conflict message.
- **`@api/schemas.zod`, `@api/error-codes` and `@types`:** the contract schema, error codes and request/`User` types.
- **`modules/users/routes.ts`:** presumably mounts this handler on `POST /users`. The file itself does not show this.

## Notes
- Only the parsed schema output reaches `userService.create`, because `create` writes whatever it is given. An undeclared key gets a 422 and never becomes a column, so operators cannot set fields like `verifiedAt`, `analyticsConsent` or an unencrypted `phone`.
- `toUserContract` picks only the `User` contract's fields, so the hashed password and tokens never reach the response. The role is read fresh from the membership just written, not from the document.
- On a 422, the close hook deletes the upload, according to the code comments.
- The handler returns promises instead of using `async`/`await`, and every failure path is handled inside it.
