---
source: src/modules/api-keys/openapi.yaml
source_sha256: 34f473f93f5f4136d8d1657e2fd52c2a0b67a184ef9295b6980d86f2b2d3a9b2
context_sha256: 6f112d02d59fe3cf46a72b6475a4cd0cde7d02ffdb77ca25a9c458161f031a08
generated_at: 2026-12-29T06:28:04.077950+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/openapi.yaml

## Purpose
OpenAPI 3.1 contract for the `api-keys` module, which manages machine-to-machine credentials (`sk_<prefix>_<secret>`). It defines the list, mint, get and revoke operations, the module's schemas, the bearer security scheme for these credentials, and the module's section of the account data export. All operations are tagged `ApiKeys` (family `Core`).

## Key elements
- **`GET /api-keys`** (`listApiKeys`): lists the tenant's keys. It needs `read:ApiKey`, takes shared `PageParam` and `PageSizeParam` plus a `sort` query (`ApiKeySort`), and returns `ApiKeysResponse`. It never returns secrets.
- **`POST /api-keys`** (`createApiKey`): mints a key and returns `ApiKeyCreated` with a `201` and a `Location` header. It needs `create:ApiKey`.
  - The plaintext secret appears only in this response.
  - `permissions` must be a non-empty subset of the caller's own tenant permissions, checked once at creation.
  - Permissions that need a freshly proved session, or that belong to session-only routes, are refused with 422.
  - It needs a critically fresh session (`401 REAUTH_REQUIRED`).
  - `expiresAt` is required, must be in the future and at most one year ahead.
- **`GET /api-keys/{id}`** (`getApiKey`): returns one `ApiKey`. A foreign-tenant, unknown or malformed id all give the same 404.
- **`DELETE /api-keys/{id}`** (`revokeApiKey`): needs `delete:ApiKey`, returns `204`, and takes effect immediately. It is a soft state change: it stamps `revokedAt` and keeps the row and its audit history.
- **`x-personal-data.apiKeys`**: this module's array of `ExportApiKey` in the `POST /account/export` response. It is metadata only, with no `hash`.
- **`components.securitySchemes.apiKeyAuth`**: HTTP bearer with no `bearerFormat`, because the key is opaque and not a JWT.
- **Schemas:**
  - `ApiKeySort`: an array of 1–3 entries from `createdAt`, `expiresAt` and `lastUsedAt`, each ascending or `-` descending.
  - `ApiKeyStatus`: `active`, `expired`, `revoked` or `suspended`.
  - `ApiKey`: the key object. `owner` is optional and absent once the account is erased. It has no `additionalProperties`.
  - `ApiKeyActions`: a server-computed `revoke` boolean for the caller.
- The schemas `ApiKeysResponse`, `ApiKeyCreated`, `CreateApiKeyRequest` and `ExportApiKey` are referenced here. Their definitions are not in the visible part of the file.

## Relationships
- Shared parameters, responses, headers and the `Id` schema come from `../../../shared/contracts/openapi.root.yaml` through `$ref`. These include `PageParam`, `PageSizeParam`, `IdPathParam`, `Unauthorized`, `Forbidden`, `NotFound`, `ValidationError`, `NoContent` and `Location`.
- The account-export bundler reads `x-personal-data` to add the `apiKeys` section to `AccountExportResponse`. Removing the module removes that section.
- `src/modules/notes/openapi.yaml` and `src/modules/personal-tokens/openapi.yaml` are sibling module contracts. The visible content has no `$ref` to either, so the link is structural, not a direct reference.
- The description of `createApiKey` points to `docs/understand/security.md#machine-to-machine-credentials`.

## Notes
- **Sorting:** it follows the JSON:API form (`?sort=-lastUsedAt,expiresAt`), with `style: form` and `explode: false`. Ties end on the id (`docs/reference/sorting.md`).
- **Status order:** it is checked as revoked, then expired, then suspended, so a revoked key never reads as `suspended`. `suspended` means the owner is banned. The key gets 401 and recovers if the ban is lifted.
- **Key lifecycle:**
  - A key's permissions are fixed at creation. To change them, create a new key and revoke the old one.
  - A key keeps working if its owner leaves or is demoted.
  - Keys a person created are revoked when they log out everywhere, reset their password or report an email change as not theirs.
  - Mail notifications go out on create and on revoke.
- **Open `x-error-codes`:** `createApiKey` has `x-error-codes:` with no value (null). Check whether that is intentional.
- **Scheme name:** the security scheme is named `apiKeyAuth`, but the operations list `bearerAuth` with permission scopes (`read:ApiKey`, and so on). The `bearerAuth` scheme is not defined in the visible part of this file.
