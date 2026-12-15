---
source: src/modules/api-keys/openapi.yaml
source_sha256: 7909b55a8b9c7db34fb891a28dfe789a78c9716f17087303b9d5c2e02fefaad2
context_sha256: 723118029370dce55040be5c21964dd8b0dfa13d5a6a492c61242d4a1a38f933
generated_at: 2026-12-14T11:45:47.606100+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract for the `api-keys` module. It defines the endpoints and schemas for machine-to-machine credentials: listing, minting, fetching and revoking them. It also declares the module's section of the account data export.

## Key elements
- **Tag `ApiKeys`** (`x-family: Core`): groups the module's operations.
- **`x-personal-data.apiKeys`**: this module's section of the `POST /account/export` response. It is an array of `ExportApiKey`. The bundler adds it to `AccountExportResponse`, and removing the module removes the section.
- **`GET /api-keys`** (`listApiKeys`, needs `read:ApiKey`):
  - Lists the tenant's keys, newest first by default.
  - Takes the shared `PageParam` and `PageSizeParam`, plus a `sort` query parameter (form style, `explode: false`, JSON:API grammar such as `-lastUsedAt,expiresAt`).
  - Never returns secrets.
- **`POST /api-keys`** (`createApiKey`, needs `create:ApiKey`):
  - Mints `sk_<prefix>_<secret>` and returns it in plaintext once, in the 201 response. The response also carries a `Location` header.
  - `permissions` must be a non-empty subset of the caller's own current permissions.
  - Permissions that need a fresh session, and session-only permissions such as `read:Stats`, the inbox and the key list itself, are refused with 422.
  - Needs a critically fresh session (`401 REAUTH_REQUIRED`).
  - `expiresAt` is required, must be in the future and at most one year ahead.
- **`GET /api-keys/{id}`** (`getApiKey`, needs `read:ApiKey`): returns one key. A key from another tenant, an unknown id and a malformed id all give the same 404.
- **`DELETE /api-keys/{id}`** (`revokeApiKey`, needs `delete:ApiKey`): a soft revoke that stamps `revokedAt`. It takes effect immediately and returns 204. The row and its audit history stay readable.
- **Schemas**:
  - `ApiKeySort`: array of 1–3 values from `createdAt`, `expiresAt` and `lastUsedAt`, each with an optional `-` prefix for descending.
  - `ApiKeyStatus`: `active`, `expired`, `revoked` or `suspended`.
  - `ApiKey`: has `id`, `name`, `publicPrefix`, `permissions`, `status`, `lastUsedAt`, `expiresAt`, `revokedAt`, `createdAt`, `updatedAt` and `actions`.
  - `ApiKeyActions`: `{ revoke: boolean }`, decided per caller.
  - `ExportApiKey`: the `ApiKey` shape without `actions`, since `actions` is per caller.
  - Also referenced but defined beyond the visible portion: `ApiKeysResponse`, `CreateApiKeyRequest` and `ApiKeyCreated`.

## Relationships
- **`shared/contracts/openapi.root.yaml`**: supplies the shared pieces this file references through relative `$ref`s:
  - Parameters: `PageParam`, `PageSizeParam`, `IdPathParam`.
  - Responses: `Unauthorized`, `Forbidden`, `ValidationError`, `NotFound`, `NoContent`.
  - The `Location` header and the `Id` schema.
  - The security scheme `bearerAuth` is used here but not defined in this file.
- **`src/modules/webhooks/openapi.yaml`**: a sibling module contract. It sits in the same graph neighborhood, and nothing visible in this file references it directly.

## Notes
- The plaintext secret appears only in the `POST` response. It never appears in the list, the get or the export.
- A key's permissions are re-floored against the minter's current permissions on every request. `ApiKey.permissions` is only the snapshot taken at mint time.
- `suspended` means the minter is banned, soft-deleted or erased. The key is refused with 401 and returns if they are restored. Status is checked in the order revoked, expired, then suspended, so a revoked key never reads as `suspended`.
- The `POST` description lists when keys are revoked automatically:
  - A person's keys are revoked on logout-everywhere, a password reset, or an email change they report as not theirs.
  - A staff member's keys are revoked when they lose their last authenticator app.
- The `createApiKey` operation has an empty `x-error-codes:` key in the visible content.
- All object schemas use `additionalProperties: false`.
- The file points to `docs/understand/security.md#machine-to-machine-credentials` and `docs/reference/sorting.md` for the security and sorting rules.
