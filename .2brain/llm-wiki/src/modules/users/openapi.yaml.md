---
source: src/modules/users/openapi.yaml
generated_at: 2026-12-14T12:19:31.697917+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/openapi.yaml

## Purpose
This is the OpenAPI 3.1 contract for the `users` module (`title: users — module contract`, version `0.1.0`). It describes the module's HTTP operations for administering user accounts and their roles. It also holds the module's error codes, its tag, and its section of the account data export. A bundler combines it with the shared root contract.

## Key elements
- **`x-error-codes`** (top level): module-specific 409 codes.
  - Restore: `USER_NOT_DELETED`, `USER_ERASURE_DUE`.
  - Activate/deactivate: `USER_ALREADY_ACTIVE`, `USER_ALREADY_INACTIVE`.
  - Roles: `USER_ROLE_ALREADY_ASSIGNED`, `USER_ROLE_NOT_ASSIGNED`.
  - Their descriptions reference `/users/{id}/activate`, `/deactivate`, `/assign-role` and `/revoke-role`.
- **`tags`**: a single `Users` tag with `x-family: Core`.
- **`x-personal-data`**: adds a `signInMethods` section to `AccountExportResponse` for `POST /account/export`. Its schema is `ExportSignInMethods`. Removing the module removes the section.
- **`GET /users`** (`listUsers`):
  - Paginated list, marked `x-cache: private-no-cache`.
  - Uses the shared `PageParam`, `PageSizeParam`, `TextParam` and `IdParam`.
  - Local filters are `email`, `username` (max 50), `active` and `deleted` (`DeletedFilter`: `exclude`, `only` or `include`).
  - `sort` uses the JSON:API form (`?sort=-price,title`), with the `UserSort` schema.
  - Returns `UsersResponse`.
  - Security is `bearerAuth` or `apiKeyAuth` with scope `read:User`.
- **`POST /users`** (`createUser`):
  - Accepts JSON or multipart (optional image).
  - The body has no password field. The owner is mailed a link to choose one.
  - Returns 201 with a `Location` header and the shared `User` schema.
  - Declares `REAUTH_REQUIRED` for 401 and `ROLE_MANAGEMENT_REQUIRED` for 403.
  - Also documents 409 (address taken), 422 and 429.
- **`/users/{id}`**: `x-versioned: [get, put, patch, delete]`.
  - `GET` (`getUserById`) is equivalent to `GET /users?id={id}`.
  - `PUT` (`replaceUserById`) is a full replace per RFC 9110. Omitted optional fields are cleared. `email`, `password` and the image are outside the representation.
  - The `PATCH` operation (`updateUserById`) is a merge per RFC 7396. It accepts `application/json`, `application/merge-patch+json` and multipart.
  - `PUT` and `PATCH` both declare `ROLE_MANAGEMENT_REQUIRED` for 403.
- **Local schemas** (referenced as `#/components/schemas/...`): `UserSort`, `UsersResponse`, `CreateUserRequest(Multipart)`, `ReplaceUserByIdRequest(Multipart)`, `UpdateUserByIdRequest(Multipart)` and `ExportSignInMethods`.

## Relationships
- **`shared/contracts/openapi.root.yaml`**: the shared source of parameters (`PageParam`, `PageSizeParam`, `TextParam`, `IdParam`, `IdPathParam`), schemas (`Email`, `DeletedFilter`, `User`), responses (`Unauthorized`, `Forbidden`, `NotFound`, `Conflict`, `ValidationError`, `TooManyRequests`) and the `Location` header. All are pulled in through relative `$ref`s.
- **`src/modules/users/authorization.yaml`**: a sibling file in the same module. This page's visible content doesn't show how the two link. The scopes used here (`read:User`, `create:User`, `update:User`) are the ones it would be expected to cover.

## Notes
- The `x-versioned` comments say the bundler adds `ETag` and `Content-Location` to 2xx answers on `/users`, and `If-Match` plus a 412 to the listed writes on `/users/{id}`. Those additions are not written in this file.
- Comments say `uploadLimiter` sits in front of the create and replace routes (see `routes.ts`), which is why they document 429.
- The `x-error-codes` declared per operation use codes such as `REAUTH_REQUIRED` and `ROLE_MANAGEMENT_REQUIRED`. They are not defined in this file.
- Several error codes in the top-level `x-error-codes` belong to restore, activate, deactivate, assign-role and revoke-role endpoints. Those paths are not in the section shown here.
