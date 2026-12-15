---
source: src/modules/antibot/openapi.root.yaml
source_sha256: 75cd76c1ebe67c555842c07923bef6a6572c90bc4e24bc7a7f09f56765b5038e
context_sha256: 9196abc774f9decd5d5316dd4e9b00a4897c4fadc36b42edde0ee06697dcd2d8
generated_at: 2026-12-14T11:43:30.024645+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/antibot/openapi.root.yaml

## Purpose
An OpenAPI fragment that extends the root contract's `Config` schema (returned by `GET /config`) with the `antibot` module's human-challenge setup. A client reads this before submitting a guarded form. It isn't a standalone OpenAPI document. The bundler merges it into the root contract, and it is removed along with the module.

## Key elements
- `x-extends: Config: [ConfigAntibot]` – tells the bundler to add `ConfigAntibot` to the root `Config` schema.
- `components.schemas.ConfigAntibot` – declares `antibot` as a required property.
- `antibot` property – a `$ref` to `AntibotConfig` in `./openapi.yaml#/components/schemas/AntibotConfig`.

## Relationships
- `src/modules/antibot/openapi.yaml` – the module's own contract. It defines the `AntibotConfig` schema that this fragment references.

## Notes
- Once merged, `antibot` is required in `Config`, so `GET /config` must always include it while the module is present.
- Because the fragment lives inside the module, removing the module also removes this extension of `Config`.
- The file header says the merge is done by the bundler (`x-properties-from`, in `scripts/contracts/openapi-extensions.ts`).
