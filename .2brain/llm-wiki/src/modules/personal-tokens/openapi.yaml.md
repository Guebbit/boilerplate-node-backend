---
source: src/modules/personal-tokens/openapi.yaml
source_sha256: 98ec04b55c014859c599a8ce45df613ca9e8a095c6943a55f7bca9a0d1cf64ae
context_sha256: cd482e74a6def17bcdf75dab4520ca74d989090e9f674ad9637fddd9bf72a995
generated_at: 2026-12-29T06:33:07.629758+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/personal-tokens/openapi.yaml

## Purpose
OpenAPI 3.1 contract for the `personal-tokens` module (version 0.1.0). It defines the API for personal access tokens (`pat_<prefix>_<secret>`). These are tokens a person creates for their own scripts, which act as that person within the rules they chose. The file covers the endpoints for the owner and for staff, the module's error code, its contribution to the account data export, and its schemas and security scheme.

## Key elements
- **Tag `PersonalTokens`** (`x-family: Core`): groups every operation in the file.
- **`x-error-codes`**: declares `PERSONAL_TOKEN_LIMIT_REACHED` (409). It is returned when a person already holds the maximum number of live tokens. The create operation references it.
- **`x-personal-data`**: adds a `personalTokens` array of `ExportPersonalToken` to `AccountExportResponse` for `POST /account/export`. It holds metadata only, with no hash and no public prefix.
- **Owner endpoints (`/account/personal-tokens...`)**:
  - `GET` `listPersonalTokens`: lists the caller's own tokens. It takes `sort`, `PageParam` and `PageSizeParam`, and needs `read:PersonalToken`.
  - `POST` `createPersonalToken`: needs `create:PersonalToken`. It returns 201 with `PersonalTokenCreated`, which carries the one-time plaintext secret, and sets a `Location` header.
  - `GET /options` `getPersonalTokenOptions`: returns `PersonalTokenOptions`, the permissions on offer and the latest allowed expiry.
  - `GET /{id}` `getPersonalToken`: returns one of the caller's tokens.
  - `DELETE /{id}` `revokePersonalToken`: needs `delete:PersonalToken`. It returns 204.
- **Staff endpoints**:
  - `GET /personal-tokens` `listAllPersonalTokens`: needs `readAll:PersonalToken`. It filters by `credential` and `owner`, which combine.
  - `DELETE /personal-tokens/{id}` `revokePersonalTokenAsStaff`: needs `deleteAll:PersonalToken`.
- **Components**: the schemas referenced are `PersonalToken`, `PersonalTokensResponse`, `PersonalTokenCreated`, `CreatePersonalTokenRequest`, `PersonalTokenSort`, `PersonalTokenOptions` and `ExportPersonalToken`. A `personalTokenAuth` HTTP bearer scheme is also defined. Its description says it is an opaque `pat_...` token.

## Relationships
- **`shared/contracts/openapi.root.yaml`**: the source of the shared parameters (`PageParam`, `PageSizeParam`, `IdPathParam`), responses (`Unauthorized`, `Forbidden`, `NotFound`, `Conflict`, `ValidationError`, `NoContent`) and the `Location` header.
- **`src/modules/api-keys/openapi.yaml`**: a sibling credential module. A comment in this file says `personalTokenAuth` omits `bearerFormat` for the same reason as `apiKeyAuth`. It also says a `pat_` token is told apart from an `sk_` key only by its prefix.
- **`src/modules/notes/openapi.yaml`**: a graph neighbor. The visible content shows no direct reference to it.

## Notes
- The secret appears only in the `POST` response. No list or get response ever returns it.
- Creation needs a critically fresh session (`401 REAUTH_REQUIRED`). `expiresAt` is required and must be in the future and at most one year ahead, otherwise the response is 422. The limit is 50 live tokens per person.
- The operations declare `bearerAuth` scopes, not `personalTokenAuth`. The descriptions say the owner endpoints are reached with a session only, and "a token never manages tokens".
- Revocation is a soft state change: `revokedAt` is stamped and the row stays readable. It is immediate and idempotent.
- A token's permissions are capped at what its owner holds at the moment of each call. A token can never reach account security or money.
- Another person's token, an unknown id and a malformed id all return the same 404 on the owner endpoints, even for administrators. Staff revoke through `DELETE /personal-tokens/{id}`.
- Mail notifications:
  - The owner is mailed when a token is created.
  - The owner is mailed when staff revoke a token, unless the owner revoked it.
  - Revoking your own token sends no mail.
  - All of a person's tokens are revoked, with a mailed list, when they change or reset their password, log out everywhere, or report an email change as not theirs.
