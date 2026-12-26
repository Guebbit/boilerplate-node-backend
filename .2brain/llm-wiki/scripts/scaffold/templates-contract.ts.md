---
source: scripts/scaffold/templates-contract.ts
source_sha256: 561690c5ebb422c046c56a99b9bb869c3788d7d6934e0b794da2eefe583d30c9
context_sha256: bf07c50c61a7baedd4b602ff6db3686ac2fed8143d8982cae3fe16a4eade3334
generated_at: 2026-12-24T23:34:29.252977+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/templates-contract.ts

## Purpose
Generates the text of a scaffolded module's own `openapi.yaml`, the contract fragment that the root assembler later completes. Paths and tags reach the root bundle by themselves, so the fragment only has to describe the module's routes and its local schemas.

## Key elements
- `openapiFragment(names, tier)`: the only export. It returns the YAML string for a module, built from a template literal filled with `ModuleNames` spellings. It contains:
  - **Header and tag:** an `info` block and one tag. The tag's `x-family` is `TAG_FAMILY_OF_TIER[tier]`, or `'Other'` when the tier isn't in that map.
  - **Collection path (`names.basePath`):**
    - The `get` operation is the list route. It takes the shared page and page-size parameters plus a `sort` query parameter, and it is marked `x-cache: private-no-cache`.
    - The `post` operation creates an item and returns `201` with a shared `Location` header.
  - **Item path (`names.basePath/{id}`):** `get`, `put` (replace), `patch` (merge) and `delete`. `patch` accepts both `application/json` and `application/merge-patch+json`. `delete` returns the shared `NoContent` response.
  - **Security:** every operation lists `bearerAuth`, `apiKeyAuth` and `personalTokenAuth`, with scopes `read:`, `create:`, `update:` or `delete:` plus the entity name.
  - **Local schemas:** the `<Plural>Response` list wrapper, `<Entity>Sort`, `<Entity>`, `<Entity>Actions`, `Create<Entity>Request`, `Replace<Entity>Request` and `Update<Entity>Request`. The visible part of the file stops partway through the update schema.
- `ROOT`: the relative path to the shared `openapi.root.yaml`. Shared parameters, responses, headers and schemas (`PageParam`, `IdPathParam`, `PaginationMeta`, `Id`) are referenced through it.
- `errorResponse(status, component)`: builds one indented `$ref` line for a responses map.
- `KEYED_ERRORS`, `KEYED_ERRORS_WITH_NOT_FOUND`, `PATH_ONLY_ERRORS`: pre-joined error response blocks that are interpolated into the operations.

## Relationships
- `scripts/contracts/fragments.ts`: provides `TAG_FAMILY_OF_TIER`, which maps a tier to the API-docs family of the module's tag.
- `scripts/scaffold/names.ts`: provides the `ModuleNames` type (`kebab`, `entity`, `entityCamel`, `words`, `plural`, `basePath`) that fills the template.
- `scripts/scaffold/plan.ts`: a graph neighbor of this file. The visible content doesn't show how the two interact.

## Notes
- The error sets differ by route:
  - List and create answer 401, 403 and 422.
  - The `get` and `delete` operations on the item path answer 401, 403 and 404, with no 422 because there is no body or query to fail. A malformed id is reported as the 404.
  - `put` and `patch` answer 401, 403, 404 and 422.
- The YAML is indented with 4 spaces and the error lines are pre-indented to 16 spaces. Edits to the template must keep that indentation or the interpolated blocks will misalign.
- `put` requires `name`. `patch` has every field optional, and `null` clears `notes`.
- The `Actions` schema (`update`, `delete` booleans) lets clients render controls from server-decided permissions.
