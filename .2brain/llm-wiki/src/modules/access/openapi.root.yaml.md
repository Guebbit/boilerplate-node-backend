---
source: src/modules/access/openapi.root.yaml
source_sha256: 3ab0e323bf82faf64cc5c067d316594e790d26115beed1a5c8a79944f611db1c
context_sha256: 1d646b07662a5da53454a9ff7660c5c20e2ec91ad9f964098e91b8dd8a623520
generated_at: 2026-12-14T11:06:43.080793+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/openapi.root.yaml

## Purpose
An OpenAPI fragment (not a standalone document) that declares what the `access` module adds to the root contract's `AccountView` schema, returned by `GET /account`. It exposes what the caller may do (their abilities). It lives inside the module, so it is removed together with the module.

## Key elements
- `x-extends`: maps `AccountView` to `[AccountViewAbilities]`. The bundler uses this to merge the listed schemas into the root `AccountView`.
- `components.schemas.AccountViewAbilities`: the schema being merged in. It has a required `abilities` property.
- `abilities`: a `$ref` to `./openapi.yaml#/components/schemas/Abilities`, the schema defined in the module's own OpenAPI file.

## Relationships
- `shared/contracts/openapi.root.yaml`: the root contract that defines `AccountView` and `GET /account`. This fragment extends that schema, and the bundler merges it in.
- `src/modules/access/openapi.yaml`: the module's main OpenAPI file. It defines the `Abilities` schema that `abilities` references.

## Notes
- The merge is done by the bundler via `x-properties-from` (see `scripts/contracts/openapi-extensions.ts`). The file itself uses the `x-extends` key.
- Because `abilities` is `required`, the merged `AccountView` will require it.
