---
source: src/modules/admin-key/openapi.yaml
source_sha256: 3436493b4da69b12c27589f6448373dc8006ce556e8e5e36f30e192fa1c9c2fc
context_sha256: f64e9c5d933960dbd5eaf94d432f0472d8c4da9f76d507611d71a96d4165b513
generated_at: 2026-12-24T23:33:12.045652+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/admin-key/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract (version `0.1.0`) for the `admin-key` module. It describes the "empty tier's" only sign-in: a single shared admin key sent as a bearer token. The one route reports whether the server accepts the key it is given.

## Key elements
- **Tag `AdminKey`**: marked `x-family: Core`. It groups this module's operations.
- **`GET /admin-key`** (`operationId: checkAdminKey`): "Check the admin key".
  - Returns `204` when the bearer token is the deployment's admin key.
  - Returns `401` for any other token, or none.
  - Reads and changes nothing.
  - Declares `x-cache: no-store`.
  - Requires the `bearerAuth` security scheme.
- **`401` response**: a `$ref` to `components/responses/Unauthorized` in the shared root contract, not defined locally.

## Relationships
- **`shared/contracts/openapi.root.yaml`**: the `401` response is a `$ref` to `#/components/responses/Unauthorized` there. The `bearerAuth` scheme named in `security` is not defined in this file. It presumably comes from the root contract, but that definition isn't visible here.
- **`src/modules/admin-key/module.ts`**: the module's implementation sits beside this contract. This file doesn't show how the two are linked.

## Notes
- The `204` response has no body, and the file defines no schemas or components of its own.
- The `x-family` and `x-cache` fields are vendor extensions, not standard OpenAPI.
