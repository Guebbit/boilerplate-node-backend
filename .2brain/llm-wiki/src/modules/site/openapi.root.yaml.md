---
source: src/modules/site/openapi.root.yaml
source_sha256: 9ae3dde0d3056d9652ae18c1cbd14c24f3a6cc62783715384e66d9bc38ebdb1c
context_sha256: 062e2b017e61cf2ecb5295f97d1d02ab1ff5cc53f015aba99004b381ddf3811a
generated_at: 2026-12-14T08:20:09.629001+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/openapi.root.yaml

## Purpose
A module-owned OpenAPI fragment that extends the root contract's `Config` schema (the response of `GET /config`) with the operator's legal identity, once set. It is not a standalone document. The bundler merges it into the root contract, and it is removed together with the `site` module.

## Key elements
- `x-extends: Config: [ConfigSite]`: tells the bundler to add the properties of `ConfigSite` to the root `Config` schema (handled via `x-properties-from`, in `scripts/contracts/openapi-extensions.ts`).
- `components.schemas.ConfigSite`: the schema fragment being merged in. It has a single property, `operator`.
- `operator`: a `$ref` to `Operator` in `./openapi.yaml#/components/schemas/Operator`.

## Relationships
- `src/modules/site/openapi.yaml`: the module's main contract. It defines the `Operator` schema that this file's `operator` property references via `$ref`. This file only references it and does not redefine it.

## Notes
- The `x-extends` and `x-properties-from` keys are custom extensions. They are processed by the bundler, not by standard OpenAPI tooling, so this file is not valid on its own as a full OpenAPI document.
- Keeping the `Config` extension here, rather than in the root, lets the `site` module be removed without leaving its fields in the root contract.
