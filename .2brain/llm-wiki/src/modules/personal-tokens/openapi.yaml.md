---
source: src/modules/personal-tokens/openapi.yaml
source_sha256: c0c63f3837bbc84e337dce8f7e1d496e699ec1b72823c7668197500be896d693
context_sha256: a70a109f3ea15465272333ba8e4359e17110fc80c59cc80175d27339954e6503
generated_at: 2026-12-25T00:28:11.116229+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/openapi.yaml

## Purpose
OpenAPI 3.1 contract for the `personal-tokens` module. It defines the HTTP surface for personal access tokens (`pat_<prefix>_<secret>`). These are a person's own scripts, acting as them within the rules they chose. The file also declares the module's error codes and its section of the account data export.

## Key elements
- **Tag `PersonalTokens`** (`x-family: Core`): groups all operations in this file.
- **`x-error-codes`**: declares `PERSONAL_TOKEN_LIMIT_REACHED` (409). It is attached to `createPersonalToken` via an operation-level `x-error-codes`.
- **`x-personal-data.personalTokens`**: the module's section of the `POST /account/export` response. It is an array of `ExportPersonalToken`. The bundler adds it to `AccountExportResponse`. It holds metadata only, with no hash and no public prefix.
- **Self-service paths (`/account/personal-tokens`)**:
  - `listPersonalTokens` (list) needs `read:PersonalToken`. It takes page, page size and `sort` parameters.
  - `createPersonalToken` (`POST`) needs `create:PersonalToken`. It returns 201 with a `Location` header and a `PersonalTokenCreated` body that carries the one-time plaintext secret.
  - `getPersonalToken` (fetch one by id) needs `read:PersonalToken`.
  - `revokePersonalToken` (`DELETE`) needs `delete:PersonalToken`.
- **Staff paths**:
  - `/personal-tokens` list (`listAllPersonalTokens`) needs `readAll:PersonalToken`.
  - `DELETE /personal-tokens/{id}` (`revokePersonalTokenAsStaff`) needs `deleteAll:PersonalToken`.
- **Schemas** (in `components.schemas`):
  - `PersonalTokenSort`: an array of 1–3 values from `createdAt`, `expiresAt` and `lastUsedAt`, each ascending or descending.
  - `PersonalTokenStatus`: `active`, `expired`, `revoked` or `suspended`.
  - `PersonalToken`: `id`, `name`, `publicPrefix`, `status`, `permissions`, `expiresAt`, `createdAt`, `updatedAt` and `actions`. An optional `owner` object appears on the staff list only.
  - Other schemas are referenced (`PersonalTokensResponse`, `CreatePersonalTokenRequest`, `PersonalTokenCreated`, `ExportPersonalToken`). Their definitions are not visible in the excerpt.

## Relationships
- **`shared/contracts/openapi.root.yaml`**: supplies the shared building blocks through relative `$ref`s. These are the `PageParam`, `PageSizeParam` and `IdPathParam` parameters, the `Unauthorized`, `Forbidden`, `NotFound`, `Conflict`, `ValidationError` and `NoContent` responses, the `Location` header and the `Id` schema.
- **`src/modules/personal-tokens/authorization.yaml`**: the neighboring authorization file. This contract's `bearerAuth` scopes (`read`, `create`, `delete`, `readAll` and `deleteAll`, each on `PersonalToken`) are the permission names it presumably defines. The excerpt does not show that file, so this link is not confirmed.

## Notes
- The plaintext token secret appears only in the `POST` 201 response. No other response returns it.
- The self-service endpoints are reachable with a session only. A token never manages tokens.
- Create needs a critically fresh session (`401 REAUTH_REQUIRED`). `expiresAt` is required, must be in the future and at most one year ahead, or the request gets a 422. The limit is 50 live tokens per person.
- `permissions` must be a non-empty subset of what the caller holds now. A token's effective rules are capped at what its owner holds at the moment of each call.
- Revocation is a soft state change. `revokedAt` is stamped and the row stays readable. It is immediate and idempotent.
- Another person's token, an unknown id and a malformed id all return the same 404 on the self-service paths, administrators included. Staff must use `DELETE /personal-tokens/{id}`.
- `PersonalTokenStatus` is checked in this order: `revoked`, `expired`, then `suspended`. A revoked token therefore never reads as `suspended`. `suspended` means the owner cannot sign in, and it clears when the account is restored.
- Side effects described in the operation text:
  - The owner is mailed when a token is created.
  - The owner is mailed when staff revoke their token, unless they revoked it themselves.
  - All of a person's tokens are revoked on a password change or reset, logout everywhere, or an email change reported as not theirs.
  - Revoking your own token sends no mail.
