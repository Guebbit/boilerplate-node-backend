---
source: src/modules/users/openapi.yaml
source_sha256: c50dcde30d6f3fb6e6b5896a294e3f65069a657b1c32bcd632febdfc8bb68876
context_sha256: d622f888ceb30a0f4ad6b434e52bb7b730cccd95fa726e832a164a9ef3ffa2d5
generated_at: 2026-12-19T06:23:42.329988+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/openapi.yaml

## Purpose
OpenAPI 3.1 contract (v0.1.0) for the `users` module. It defines the module's HTTP operations, schemas and error codes for administering user accounts and their roles. It also declares the module's contribution to the account data export. Shared building blocks are referenced from the root contract rather than redefined here.

## Key elements
- **`x-error-codes`** – module-specific 409 errors: `USER_NOT_DELETED`, `USER_ERASURE_DUE`, `USER_ALREADY_ACTIVE`, `USER_ALREADY_INACTIVE`, `USER_ROLE_ALREADY_ASSIGNED`, `USER_ROLE_NOT_ASSIGNED`. Their descriptions mention restore, activate, deactivate, assign-role and revoke-role operations.
- **`tags`** – a single `Users` tag (`x-family: Core`).
- **`x-personal-data`** – adds a `signInMethods` section to the `POST /account/export` response. Its schema is `#/components/schemas/ExportSignInMethods`. The bundler adds it to `AccountExportResponse`, and removing the module removes the section.
- **`/users`**
  - `GET listUsers`: paginated, with `x-cache: private-no-cache`. Query params are page, page size, `sort` (JSON:API style, e.g. `-price,title`, comma-separated), text, id, `email`, `username` (max 50), `active` and `deleted` (`exclude` by default, `only` or `include`). Needs `read:User`.
  - `POST createUser`: needs `create:User`. It accepts JSON or multipart (optional image). It has no password field. The owner is mailed a link to choose a password. It returns 201 with a `Location` header and has 409 (address taken) and 429 (`uploadLimiter`) responses. Its `x-error-codes` list `REAUTH_REQUIRED` (401) and `ROLE_MANAGEMENT_REQUIRED` (403).
- **`/users/{id}`**
  - `GET getUserById`: needs `read:User`. It is equivalent to `GET /users?id={id}`.
  - `PUT replaceUserById`: full replacement (RFC 9110 §9.3.4), so omitted optional fields are cleared. It needs `update:User`. Email and password are excluded because the owner changes them through `/account`. The image is set by upload, cleared by an explicit `imageUrl: null`, and kept if the PUT doesn't mention it.
  - `PATCH updateUserById`: merge patch (RFC 7396). It accepts `application/json`, `application/merge-patch+json` and multipart.
  - The shown content ends partway through the PATCH responses, so later operations and the `components` section are not covered here.
- Auth on every operation: `bearerAuth` or `apiKeyAuth` with a `<verb>:User` scope.

## Relationships
- **`shared/contracts/openapi.root.yaml`** – referenced throughout via relative `$ref`s for:
  - parameters (`PageParam`, `PageSizeParam`, `TextParam`, `IdParam`, `IdPathParam`);
  - schemas (`Email`, `DeletedFilter`, `User`);
  - responses (`Unauthorized`, `Forbidden`, `NotFound`, `ValidationError`, `Conflict`, `TooManyRequests`);
  - the `Location` header.
- **`src/modules/users/authorization.yaml`** – no direct reference appears in the visible content. The `read:User`, `create:User` and `update:User` scopes and the `ROLE_MANAGEMENT_REQUIRED` code are presumably related to it, but that isn't shown here.

## Notes
- `x-versioned` on `/users` (`[post]`) and `/users/{id}` (`[get, put, patch, delete]`) is a bundler directive. It adds `ETag` and `Content-Location` to 2xx responses on `/users`. On `/users/{id}` it adds an `If-Match` parameter and 412 to the listed writes, and `ETag` to the 200s. These are not written out in the source.
- Local schemas (`UsersResponse`, `UserSort`, `CreateUserRequest*`, `ReplaceUserByIdRequest*`, `UpdateUserByIdRequest*`) use `#/components/schemas/...`. `User` comes from the root contract.
- The 429 responses note that `uploadLimiter` sits in front of those routes (see `routes.ts`).
- The `deleted=only` filter returns an empty page for callers who cannot see deleted rows.
