---
source: src/modules/api-keys/openapi.yaml
source_sha256: c999f33c0cb370e7d1520f1f2a2e03e27920daf799ccf2937c69dac26f6dcd91
context_sha256: 03161c8a6dabcf5ebea13acf78dbfd83507247f0bc3b6312970dd6c3b70d8e9c
generated_at: 2026-12-25T00:15:56.602966+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/api-keys/openapi.yaml

## Purpose
OpenAPI 3.1 contract for the `api-keys` module. It covers machine-to-machine credentials: listing, minting, fetching and revoking them. It also declares the module's section of the account data export. Shared parameters, responses, headers and the `Id` schema are `$ref`'d from `shared/contracts/openapi.root.yaml`.

## Key elements
- **Tag `ApiKeys`** (`x-family: Core`): groups all operations in this file.
- **`x-personal-data.apiKeys`**: adds an array of `ExportApiKey` to `AccountExportResponse` for `POST /account/export`. The bundler does the merge, and removing the module removes the section. It carries metadata only, with no `hash`.
- **`GET /api-keys`** (`listApiKeys`, `read:ApiKey`): lists the tenant's keys.
  - It takes `PageParam`, `PageSizeParam` and a `sort` query param (`ApiKeySort`, comma-separated, `-` for descending).
  - It never returns a secret.
  - It returns `ApiKeysResponse`.
- **`POST /api-keys`** (`createApiKey`, `create:ApiKey`): mints an `sk_<prefix>_<secret>` credential.
  - It returns 201 with `ApiKeyCreated` and a `Location` header. The plaintext secret appears only in this response.
  - The request body is `CreateApiKeyRequest`.
  - `permissions` must be a non-empty subset of the caller's current tenant permissions.
  - `expiresAt` is required, in the future and at most one year ahead.
  - It needs a critically fresh session (`401 REAUTH_REQUIRED`).
- **`GET /api-keys/{id}`** (`getApiKey`, `read:ApiKey`): returns one `ApiKey`. Another tenant's key, an unknown id and a malformed id all give the same 404.
- **`DELETE /api-keys/{id}`** (`revokeApiKey`, `delete:ApiKey`): a soft revoke that stamps `revokedAt`. It takes effect immediately and returns 204. The row and its audit history stay readable.
- **Schemas**:
  - `ApiKeySort`: an array of 1–3 values from `createdAt`, `expiresAt` and `lastUsedAt`, each ascending or descending.
  - `ApiKeyStatus`: `active`, `expired`, `revoked` or `suspended`.
  - `ApiKey`: the full record, including `publicPrefix`, `permissions`, an optional `owner {id, username}` and `actions`.
  - `ApiKeyActions`: per-caller flags. `revoke` is false without `delete:ApiKey` or when the key is already revoked.
  - `ExportApiKey`: the `ApiKey` shape without `actions`, since `actions` is per caller.

## Relationships
- **`shared/authorization-keys.generated.yaml`**: the security requirements use `bearerAuth` scopes in the form `<action>:ApiKey` (`read`, `create`, `delete`). Permissions are spelled `<action>:<Subject>`, which matches this authorization vocabulary. The generated file's contents aren't visible here, so no direct link is confirmed.
- **`src/modules/account/asyncapi.domain-events.yaml`**: the descriptions mention mails sent when a key is created or revoked, and revocations triggered by logout-everywhere, password reset or an email-change report. These flows tie in with account events. The file shows no explicit reference.

## Notes
- **Status order**: `status` is decided in the order revoked, expired, then suspended. A revoked key never reads as `suspended`.
- **Fixed permissions**: a key's permissions are fixed at creation and not re-checked against its owner afterwards. The key keeps working if its owner leaves or is demoted, and is refused with 401 only while the owner is banned.
- **Changing permissions**: create a new key and revoke the old one.
- **Unusable permissions**: a permission is rejected with 422 if it demands a freshly proved session or covers only session-only routes, such as the key list itself.
- **Owner**: `owner` is absent once the creating account is erased.
- **`createApiKey`**: it has an empty `x-error-codes:` entry.
- **Further reading**: the file points to `docs/understand/security.md#machine-to-machine-credentials` and `docs/reference/sorting.md`.
