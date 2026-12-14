---
source: scripts/scaffold/templates-contract.ts
source_sha256: 145f6fdaabeea19bec326809ad2dfed70cc39cd887b0b903122a4a340dfccd57
context_sha256: bf07c50c61a7baedd4b602ff6db3686ac2fed8143d8982cae3fe16a4eade3334
generated_at: 2026-12-14T07:25:15.343563+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/templates-contract.ts

## Purpose
Generates the text of a scaffolded module's own `openapi.yaml` — the contract fragment that the root assembler completes (paths and tags reach the root bundle on their own). It produces a full CRUD contract for one entity, derived from the module's name spellings and tier.

## Key elements
- `openapiFragment(names, tier)` — the only export. Returns the YAML string with:
  - `info` and a single tag. The tag's `x-family` comes from `TAG_FAMILY_OF_TIER[tier]`, falling back to `'Other'`.
  - Collection path `names.basePath`: list (`get`) and create (`post`, `201` with a `Location` header).
  - Item path `names.basePath/{id}`: read (`get`), replace (`put`), patch (`patch`) and delete (`delete`, `204`).
  - Local schemas: `<Plural>Response`, `<Entity>Sort`, `<Entity>`, `<Entity>Actions`, `Create…Request`, `Replace…Request` and `Update…Request`.
- `ROOT` — relative path to the shared `openapi.root.yaml`. Shared parameters, responses, headers and schemas (`PageParam`, `PageSizeParam`, `IdPathParam`, `Unauthorized`, `Forbidden`, `NotFound`, `ValidationError`, `NoContent`, `Location`, `Id`, `PaginationMeta`) are `$ref`'d from there.
- `errorResponse(status, component)` — builds one indented `$ref` response line.
- `KEYED_ERRORS` (401, 403, 422), `KEYED_ERRORS_WITH_NOT_FOUND` (401, 403, 404, 422) and `PATH_ONLY_ERRORS` (401, 403, 404, no 422) — pre-joined error blocks spliced into the operations.

## Relationships
- `scripts/contracts/fragments.ts` — supplies `TAG_FAMILY_OF_TIER`, which maps the tier to the API-docs family of the tag.
- `scripts/scaffold/names.ts` — supplies the `ModuleNames` type (`kebab`, `entity`, `entityCamel`, `words`, `plural`, `basePath`) used for every interpolation.
- `scripts/scaffold/plan.ts` — a graph neighbor. This file does not import it, and nothing in the file shows how the two interact.

## Notes
- Each operation lists both `bearerAuth` and `apiKeyAuth` with scopes of the form `read|create|update|delete:<Entity>`.
- The list and read operations carry `x-cache: private-no-cache`.
- The replace (`put`) body requires `name` and its `notes` may be `null`. The patch body has all fields optional and is accepted as both `application/json` and `application/merge-patch+json` (RFC 7396, where `null` clears `notes`).
- The `sort` query parameter is an array enum (`createdAt`, `-createdAt`, `name`, `-name`, up to 3 entries), encoded as `form` with `explode: false`.
- The entity schema includes a server-decided `actions` object (`update`, `delete` booleans), so clients can render controls without re-implementing the permission rule.
- The YAML is hand-indented inside a template literal. The error blocks are spliced at column 0 and carry their own 16-space indentation, so changes to indentation must stay consistent with `errorResponse`.
