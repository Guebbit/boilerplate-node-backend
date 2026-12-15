---
source: scripts/scaffold/templates-contract.ts
source_sha256: 145f6fdaabeea19bec326809ad2dfed70cc39cd887b0b903122a4a340dfccd57
context_sha256: bf07c50c61a7baedd4b602ff6db3686ac2fed8143d8982cae3fe16a4eade3334
generated_at: 2026-12-14T10:14:50.698272+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/templates-contract.ts

## Purpose
Generates the text of a scaffolded module's own `openapi.yaml` contract fragment. The output is shaped so the root assembler can complete it: paths and tags reach the root bundle on their own, and shared components are referenced from the root spec rather than redefined.

## Key elements
- `openapiFragment(names, tier)` is the only export. It returns the full YAML string for a module. The string contains:
  - **Tag:** one tag named after the entity, with an `x-family` taken from `TAG_FAMILY_OF_TIER[tier]`, falling back to `'Other'`.
  - **Collection path (`names.basePath`):**
    - `get` lists a page, with `sort`, page and page-size parameters.
    - `post` creates and returns a `Location` header.
  - **Item path (`names.basePath/{id}`):**
    - `get` reads the item.
    - `put` replaces it.
    - `patch` updates it, accepting both `application/json` and `application/merge-patch+json`.
    - `delete` returns 204.
  - **Schemas:** `<Plural>Response`, `<Entity>Sort`, `<Entity>`, `<Entity>Actions`, and the `Create`, `Replace` and `Update` request schemas.
  - **Security:** each operation has `bearerAuth` and `apiKeyAuth` scopes of the form `read|create|update|delete:<Entity>`.
- `ROOT` is the relative path to `shared/contracts/openapi.root.yaml`. It is used for `$ref`s to shared parameters, responses, headers and schemas (`PageParam`, `PageSizeParam`, `IdPathParam`, `Location`, `NoContent`, `PaginationMeta`, `Id`).
- `errorResponse(status, component)` builds one indented `$ref` response line.
- `KEYED_ERRORS` is 401, 403 and 422.
- `KEYED_ERRORS_WITH_NOT_FOUND` is 401, 403, 404 and 422.
- `PATH_ONLY_ERRORS` is 401, 403 and 404.

## Relationships
- `scripts/contracts/fragments.ts` supplies `TAG_FAMILY_OF_TIER`, which maps a tier to the API-docs family of the module's tag.
- `scripts/scaffold/names.ts` supplies the `ModuleNames` type. The template uses these fields: `kebab`, `entity`, `entityCamel`, `words`, `plural` and `basePath`.
- `scripts/scaffold/plan.ts` is a graph neighbor. This file does not import it, so the planner presumably calls `openapiFragment` to produce the module's contract file.

## Notes
- The error sets differ by route shape:
  - The list and create routes use `KEYED_ERRORS`, which has no 404.
  - `put` and `patch` use `KEYED_ERRORS_WITH_NOT_FOUND`, which has both 404 and 422.
  - `get` by id and `delete` use `PATH_ONLY_ERRORS`, which has no 422. Per the source comment, there is no body or query to fail, and a malformed id yields the 404.
- `Replace…Request` requires `name` because a PUT carries the whole representation (RFC 9110 9.3.4). `Update…Request` makes every field optional (RFC 7396 merge-patch). In both, `notes` accepts `null` to clear it.
- The `sort` parameter uses JSON:API-style grammar: comma-separated, with a minus prefix for descending. It allows 1–3 entries from `createdAt`, `-createdAt`, `name` and `-name`. The comment refers to `docs/reference/sorting.md`.
- Each `<Entity>` response includes server-decided `actions` (`update`, `delete` booleans), so clients can render controls without re-implementing the permission rule.
- The YAML is built with string interpolation, so indentation inside the template literal is significant. `errorResponse` hardcodes 16 spaces to match the responses map.
