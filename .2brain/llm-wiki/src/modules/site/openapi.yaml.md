---
source: src/modules/site/openapi.yaml
source_sha256: f6ec1b82057446d0a894f2d8673efcac48853d660d4c1cc24c52f7f984e81ecc
context_sha256: b2613d80289dd3c3c4eafaba57cc4be33bcba4456e5133dc010215efc8a88c49
generated_at: 2026-12-14T08:20:20.663665+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract for the `site` module (version `0.1.0`). The module defines a schema rather than an endpoint: `paths` is empty, and the file exists to describe `Operator`, the provider identity a visitor is entitled to see before any sale or signup (e-Commerce Directive Art. 5(1), GDPR Art. 13(1)(a)). `Operator` is what `GET /config` carries as `operator`, through `ConfigSite` in `openapi.root.yaml`.

## Key elements
- **`Operator`** (`components.schemas`): an object with `additionalProperties: false`.
  - Required: `legalName`, `street`, `city`, `zip`, `country`, `email`.
  - Optional: `vatNumber`, `tradeRegister`, `registrationNumber`, `phone`.
  - Each property is documented with the `NODE_LEGAL_*` env var that sets it, for example `legalName` ← `NODE_LEGAL_NAME` and `phone` ← `NODE_LEGAL_PHONE`.
  - `country` and `email` use `allOf` with `$ref` to `CountryCode` (ISO-3166 alpha-2) and `Email`, defined in the shared `openapi.root.yaml` under `shared/contracts/`.
- **`paths: {}`**: no routes.

## Relationships
- `src/modules/site/openapi.root.yaml`: its `ConfigSite` schema references `Operator`, so `GET /config` returns it as `operator`.
- `shared/contracts/spectral.modules.yaml`: the shared Spectral rules for module contracts. This is presumably the lint ruleset applied to this file.
- `src/modules/site/module.ts`: the module's code. Per the descriptions, the deployment's `NODE_LEGAL_*` settings feed `Operator`, and the footer, Terms, Legal notice and Privacy page print it.

## Notes
- `operator` is omitted from `GET /config` until `NODE_LEGAL_NAME`, `_STREET`, `_CITY`, `_ZIP` and `_COUNTRY` are all set. `email` is not in that list: it falls back to the support address when `NODE_LEGAL_EMAIL` is unset.
- `vatNumber`, `tradeRegister`, `registrationNumber` and `phone` are absent when they don't apply. `vatNumber` is absent below the registration threshold, and the register fields when the operator is in no register.
