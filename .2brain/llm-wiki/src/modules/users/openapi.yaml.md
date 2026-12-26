---
source: src/modules/users/openapi.yaml
source_sha256: b23e4e731f188f00cf226ce7ae9096115c76acc41b9a25164193cff2a4d6e46d
context_sha256: 8ed94a99a66e886453f4f81cd5f07d6f4a0ec59db721323bfcebb67b71970024
generated_at: 2026-12-25T00:33:58.535223+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract for the users module (`title: users — module contract`, version `0.1.0`). It defines the user-administration endpoints and their module-specific error codes, tags, and account-export section. Shared parameters, responses, headers, and schemas are referenced from the root contract rather than redefined.

## Key elements
- **`x-error-codes`** (top level): the module's 409 codes.
  - `USER_NOT_DELETED` and `USER_ERASURE_DUE` cover restore.
  - `USER_ALREADY_ACTIVE` and `USER_ALREADY_INACTIVE` cover activate and deactivate.
  - `USER_ROLE_ALREADY_ASSIGNED` and `USER_ROLE_NOT_ASSIGNED` cover assign-role and revoke-role.
- **`tags`**: a single `Users` tag, with `x-family: Core`, for administering accounts and roles.
- **`x-personal-data`**: adds a `signInMethods` section, schema `ExportSignInMethods`, to the `POST /account/export` response. The bundler merges it into `AccountExportResponse`.
- **`/users`**
  - `GET listUsers`:
    - Paginated, with `PageParam` and `PageSizeParam`.
    - Filters: `TextParam`, `IdParam`, `email`, `username`, `active`, and `deleted` (the `DeletedFilter` schema: `exclude` is the default, `include`, `only`).
    - `sort` uses the JSON:API form (comma-separated, `-` for descending) and the `UserSort` schema.
    - Cached as `private-no-cache`.
  - `POST createUser`:
    - Accepts JSON or multipart (optional image).
    - Has no password field. The owner is mailed a link to choose a password.
    - Returns 201 with a `Location` header, and 409 if the address is taken.
    - Can return `REAUTH_REQUIRED` (401) and `ROLE_MANAGEMENT_REQUIRED` (403).
- **`/users/{id}`**
  - `GET getUserById`: equivalent to `GET /users?id={id}`.
  - `PUT replaceUserById`: full replacement per RFC 9110, so omitted optional fields are cleared. Credentials and image are outside the representation.
  - `PATCH updateUserById`: RFC 7396 merge. Accepts `application/json`, `application/merge-patch+json`, and multipart.
  - Further operations on this path and the rest of the file are not visible in the excerpt shown.
- **Security**: operations list `bearerAuth`, `apiKeyAuth`, and `personalTokenAuth`, each with scopes such as `read:User`, `create:User`, and `update:User`.

## Relationships
- **`shared/contracts/openapi.root.yaml`**: supplies, via relative `$ref`, the parameters (`PageParam`, `PageSizeParam`, `TextParam`, `IdParam`, `IdPathParam`), the schemas (`Email`, `DeletedFilter`, `User`), the responses (`Unauthorized`, `Forbidden`, `NotFound`, `Conflict`, `ValidationError`, `TooManyRequests`), and the `Location` header. Module-local schemas (`UsersResponse`, `CreateUserRequest`, and others) are referenced as `#/components/schemas/...`.
- **`src/modules/users/asyncapi.domain-events.yaml`**: the sibling event contract for the same module. The visible part of this file does not reference it.

## Notes
- `x-versioned` on `/users` (`[post]`) and `/users/{id}` (`[get, put, patch, delete]`) is a bundler directive. It adds `ETag` and `Content-Location` on `/users`, and `If-Match` plus a 412 response on the writes of `/users/{id}`.
- `x-error-codes` on an operation maps an HTTP status to code names, for example `'403': [ROLE_MANAGEMENT_REQUIRED]`.
- Comments say `uploadLimiter` fronts the multipart-capable routes (`POST /users`, `PUT /users/{id}`), which is why those routes document 429. The limiter itself is in `routes.ts`.
- Removing the module removes its `x-personal-data` export section.
