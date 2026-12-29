---
source: src/modules/users/openapi.yaml
source_sha256: 98ab1f788f04ee42478ecdf4fd33fcf5214a98bcc87f0b8081ae36df9e38f3da
context_sha256: 7dd747f729f8c663e53a8b9b8205aff9a8d4b5d89bfc40566a070740dc16fc84
generated_at: 2026-12-29T06:35:48.857455+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract (v0.1.0) for the `users` module. It defines the module's HTTP operations, request/response schemas, error codes, and its contribution to the account data export. Shared building blocks (parameters, responses, headers, `User`, `Email`, `DeletedFilter`) are referenced from `shared/contracts/openapi.root.yaml`.

## Key elements
- **`x-error-codes`** declares module-specific 409 errors:
  - `USER_NOT_DELETED`
  - `USER_ERASURE_DUE`
  - `USER_ALREADY_ACTIVE`
  - `USER_ALREADY_INACTIVE`
  - `USER_ROLE_ALREADY_ASSIGNED`
  - `USER_ROLE_NOT_ASSIGNED`
- **`tags`** defines the `Users` tag (family `Core`): "Administration of user accounts and their roles."
- **`x-personal-data.signInMethods`** is this module's section of the `POST /account/export` response. It references `#/components/schemas/ExportSignInMethods`. The bundler adds it to `AccountExportResponse`.
- **`/users`**
  - `GET listUsers` is a paginated list. It takes the shared `PageParam`, `PageSizeParam`, `TextParam` and `IdParam`, plus `sort` (JSON:API style, comma-separated, `-` for descending), `email`, `username`, `active` and `deleted` (`exclude`/`only`/`include`). It uses `x-cache: private-no-cache`.
  - `POST createUser` creates a user from JSON or multipart (optional image). It has no password field. The owner is mailed a link to choose their own password. It returns 201 with a `Location` header, and can also return 409 (address taken) and 429 (`uploadLimiter`).
- **`/users/{id}`**
  - `GET getUserById`
  - `PUT replaceUserById`: full replacement per RFC 9110, so omitted optional fields are cleared. Credentials and image are outside the representation.
  - `PATCH updateUserById`: RFC 7396 merge. It accepts `application/json`, `application/merge-patch+json` and multipart.
  - The listing also shows `x-versioned: [get, put, patch, delete]`, so a `delete` operation exists. It is cut off in the visible content.
- **Security**: every operation accepts `bearerAuth`, `apiKeyAuth` or `personalTokenAuth`. Scopes are `read:User`, `create:User` and `update:User`.
- **Per-operation `x-error-codes`**: `createUser` lists `REAUTH_REQUIRED` (401) and `ROLE_MANAGEMENT_REQUIRED` (403). `replaceUserById` and `updateUserById` list `ROLE_MANAGEMENT_REQUIRED` (403).
- **Other schemas**: the module also references `UsersResponse`, `UserSort`, `CreateUserRequest`, `ReplaceUserByIdRequest` and `UpdateUserByIdRequest`. Multipart variants exist for create, replace and update.

## Relationships
- The neighbor `src/modules/access/openapi.yaml` is the module that governs roles. This file's error codes (`USER_ROLE_ALREADY_ASSIGNED`, `USER_ROLE_NOT_ASSIGNED`) and the `ROLE_MANAGEMENT_REQUIRED` 403 on user writes concern role handling. The visible content does not show a direct `$ref` between the two files.
- `shared/contracts/openapi.root.yaml` supplies the shared components used throughout.

## Notes
- `x-versioned` is a bundler directive. On `/users` it covers `post`. On `/users/{id}` it covers `get`, `put`, `patch` and `delete`.
  - On `/users` it adds `ETag` and `Content-Location` to 2xx responses.
  - On `/users/{id}` it adds an `If-Match` parameter and a 412 response to the listed writes, and `ETag` to the 200s.
  - Don't declare these by hand.
- `GET /users/{id}` is described as equivalent to `GET /users?id={id}`.
- The error codes for activate, deactivate, assign-role, revoke-role and restore imply routes such as `POST /users/{id}/activate`, but those paths are not visible in the shown portion.
- The 429 on create and replace comes from `uploadLimiter` in `routes.ts`.
- `/users` GET `deleted=only` returns an empty page for callers who cannot see deleted rows.
