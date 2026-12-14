---
source: src/modules/admin-key/openapi.yaml
source_sha256: 3436493b4da69b12c27589f6448373dc8006ce556e8e5e36f30e192fa1c9c2fc
context_sha256: 6ce8b7e54da54d4964f994c7c8b04fe4ce6832b4190a63459936482492cc36af
generated_at: 2026-12-14T08:11:00.683785+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/admin-key/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract for the `admin-key` module (version `0.1.0`). It describes the module's single endpoint, which checks whether a bearer token matches the deployment's shared admin key. The key is the empty tier's only sign-in.

## Key elements
- **Tag `AdminKey`**: marked `x-family: Core`. It groups the module's operations.
- **`GET /admin-key`** (`operationId: checkAdminKey`): reads and changes nothing.
  - `x-cache: no-store`.
  - Requires `bearerAuth` (the scheme is not defined in this file).
  - `204`: the key is accepted.
  - `401`: any other token, or none. It uses a `$ref` to `Unauthorized` in `shared/contracts/openapi.root.yaml#/components/responses/Unauthorized`.

## Relationships
- **`shared/contracts/spectral.modules.yaml`**: a neighbor in the dependency graph. The file's comment about the tags it "files itself under" and the custom `x-family` and `x-cache` fields suggest this contract is linted against module rules. The rules themselves are not shown here.
- **`src/modules/admin-key/module.ts`**: the module implementation that this contract describes. The file content does not show how the two are linked.

## Notes
- The response codes are only 204 and 401. There is no response body.
- Paths are relative to the module (`/admin-key`).
- The `401` response is a `$ref` into `shared/contracts/openapi.root.yaml`, which is not among this file's graph neighbors. That file presumably also defines `bearerAuth`, but this is not visible here.
