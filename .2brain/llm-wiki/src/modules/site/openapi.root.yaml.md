---
source: src/modules/site/openapi.root.yaml
source_sha256: 9ae3dde0d3056d9652ae18c1cbd14c24f3a6cc62783715384e66d9bc38ebdb1c
context_sha256: ef76e1cf0ba137db10c82a8e0a171f2e959bc29a28fcccdfbe3f3e64eecdd6ce
generated_at: 2026-12-14T12:13:28.816439+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/openapi.root.yaml

## Purpose
An OpenAPI fragment owned by the `site` module. It extends the root contract's `Config` schema (returned by `GET /config`) with the operator's legal identity, once that identity is set. It is not a standalone document. The bundler merges it into the root contract, and it is removed along with the module.

## Key elements
- `x-extends: Config: [ConfigSite]`: an extension directive that adds `ConfigSite` to the root `Config` schema.
- `components.schemas.ConfigSite`: a schema fragment with one property, `operator`.
- `operator`: a `$ref` to `Operator` in `./openapi.yaml#/components/schemas/Operator`.

## Relationships
- `shared/contracts/openapi.root.yaml`: the root contract that defines `Config` and `GET /config`. This fragment is merged into it.
- `src/modules/site/openapi.yaml`: the module's own spec. It defines the `Operator` schema that this file's `operator` property references.

## Notes
- The merge is done by the bundler through `x-properties-from`. The implementation is in `scripts/contracts/openapi-extensions.ts`.
- The header comment says `operator` is present only "once set". `ConfigSite` declares no `required` list, so the property is optional.
- Because the fragment lives in the module, removing the module also removes its contribution to `Config`.
