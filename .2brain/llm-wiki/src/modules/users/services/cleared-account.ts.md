---
source: src/modules/users/services/cleared-account.ts
source_sha256: b764373b42c5e8307ab7258bfb51ac8c435cb9f0b33d02f805d87aae1fd284e1
context_sha256: bccadd50f95945a5ee0c5d7afa9491205ae9177d436a960c13b109e4cc51f760
generated_at: 2026-12-14T12:21:48.995948+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/cleared-account.ts

## Purpose
Provides the shared opening step for every staff action on a user account: load the account, return 404 if it doesn't exist, and return 403 if the caller may not manage a staff account. It lives in one place so that the check can't drift between copies, since a drifted copy would be a privilege bug.

## Key elements
- `withClearedAccount(id, context, next)`: the only export.
  - It loads the user from the user repository by id.
  - If there is no user, it returns a 404 reject built with `generateReject`, using the `users.not-found` message. The reject is returned, not thrown.
  - Otherwise it asks the access service for a role-protected refusal for the caller and the loaded user's id. If that yields a refusal, the refusal is returned. If not, it runs `next(user)` and returns its result.
  - The return type is `Promise<T | ResponseReject>`. `next` may return either a plain value or a promise.
  - The refusal is documented as 403 `ROLE_MANAGEMENT_REQUIRED` for a staff account the caller may not manage.

## Relationships
- `src/modules/users/repository.ts`: supplies `userRepository`, which is used to load the account.
- `src/modules/users/model.ts`: supplies the `UserDocument` type that is passed to `next`.
- `src/modules/access/index.ts`: supplies `accessService`, which is used for the staff-role protection check.
- `src/infrastructure/http/response.ts`: supplies `generateReject` and the `ResponseReject` type, used to build the 404 and to type the result.
- `src/infrastructure/i18n/index.ts`: supplies `t`, used for the not-found message.
- `src/types/index.ts` and `src/types/auth-context.ts`: provide the `CallerContext` type for the `context` parameter.
- The sibling services `activation.ts`, `remove.ts` and `update.ts` are graph neighbors. They are presumably the staff actions this wrapper serves, but the file itself doesn't reference them.

## Notes
- The check is run against the loaded account's `user.id`, not the raw `id` the caller sent. An id typed in capitals loads the same account but would miss string comparisons.
- It is marked `@internal` and is deliberately unpublished. A sibling that reached the loaded account without it would skip the staff-role protection.
- A thrown "not found" can't be told apart from a database error, so the 404 is returned as a reject instead.
- Further background is referenced in `docs/modules/users.md#soft-delete-vs-erasure`.
