---
source: scripts/scaffold/templates-contract.ts
source_sha256: 561690c5ebb422c046c56a99b9bb869c3788d7d6934e0b794da2eefe583d30c9
context_sha256: bf07c50c61a7baedd4b602ff6db3686ac2fed8143d8982cae3fe16a4eade3334
generated_at: 2026-12-24T04:19:21.696404+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/templates-contract.ts

## Purpose
Generates the text of a scaffolded module's own `openapi.yaml`: the contract fragment that the root assembler later completes, so the module's paths and tags reach the root bundle without manual wiring. It is a string template parameterised by the module's name spellings and tier.

## Key elements
- `openapiFragment(names, tier)`: the only export. It returns the YAML text for the fragment:
  - an `info` block titled `<kebab> — module contract`;
  - a tag whose `x-family` comes from `TAG_FAMILY_OF_TIER[tier]`, falling back to `'Other'`;
  - the paths `basePath` (GET list, POST create) and `basePath/{id}` (GET, PUT, PATCH, DELETE);
  - a `components.schemas` section with the schemas only these paths use.
- Schemas visible in the template: `<Plural>Response` (`items` plus `meta`, with `meta` referencing the shared `PaginationMeta`), `<Entity>Sort`, `<Entity>`, `<Entity>Actions`, `Create<Entity>Request`, `Replace<Entity>Request` and `Update<Entity>Request`. The template is cut off partway through `Update<Entity>Request`, so any schemas after that point are not covered here.
- `ROOT`: relative path to `shared/contracts/openapi.root.yaml`, used for `$ref`s to shared parameters, headers, responses and schemas.
- `errorResponse(status, component)`: builds one indented YAML response line that refs a shared response component.
- Error blocks, each a joined set of error lines:
  - `KEYED_ERRORS`: 401, 403, 422.
  - `KEYED_ERRORS_WITH_NOT_FOUND`: 401, 403, 404, 422.
  - `PATH_ONLY_ERRORS`: 401, 403, 404, with no 422.

## Relationships
- `scripts/contracts/fragments.ts`: provides `TAG_FAMILY_OF_TIER`, which maps a tier to the API-docs family used for the tag's `x-family`.
- `scripts/scaffold/names.ts`: provides the `ModuleNames` type. The template uses these fields: `kebab`, `entity`, `entityCamel`, `words`, `plural` and `basePath`.
- `scripts/scaffold/plan.ts`: a graph neighbour. Nothing in this file shows how the two interact.

## Notes
- Which errors each route gets is deliberate. Routes with a body or query get 422. Routes with only a path id (GET by id, DELETE) get no 422, because a malformed id is treated as a 404. PUT and PATCH get both 404 and 422.
- Every operation lists three security schemes: `bearerAuth`, `apiKeyAuth` and `personalTokenAuth`. Each uses a scope of the form `read|create|update|delete:<Entity>`.
- The list GET sets `x-cache: private-no-cache`, as does GET by id. The `sort` parameter follows the JSON:API grammar (`-` for descending, comma-separated) and allows at most 3 entries.
- PUT replaces the whole resource under RFC 9110, so `name` is required. PATCH accepts both `application/json` and `application/merge-patch+json` (RFC 7396). In the visible schemas, `null` is allowed for `notes` in the replace and update requests.
- The `<Entity>Actions` object (`update`, `delete` booleans) lets clients render controls from server-decided permissions instead of re-implementing the permission rule.
- The YAML is hand-indented inside a template literal. The error blocks are spliced in at column 0 because `errorResponse` already includes the indentation, so edits to indentation must keep the two consistent.
